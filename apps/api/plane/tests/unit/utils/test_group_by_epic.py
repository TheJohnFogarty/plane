# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import pytest
from django.utils import timezone

from plane.db.models import Issue, IssueType, Project
from plane.utils.grouper import issue_group_values, issue_on_results, issue_queryset_grouper
from plane.utils.issue_filters import epic_group_q, hierarchy_filters_q
from plane.utils.issue_query import annotate_issue_board_qs
from plane.utils.paginator import GroupedOffsetPaginator


@pytest.fixture
def epic_board(workspace):
    project = Project.objects.create(name="Board", identifier="EPICS", workspace=workspace)
    epic_type = IssueType.objects.create(workspace=workspace, name="Epic", is_epic=True)
    task_type = IssueType.objects.create(workspace=workspace, name="Task", is_epic=False)

    def make(name, issue_type=task_type, parent=None):
        return Issue.objects.create(name=name, project=project, workspace=workspace, type=issue_type, parent=parent)

    epic = make("Epic A", epic_type)
    empty_epic = make("Epic B", epic_type)
    task = make("Plain parent")
    return {
        "project": project,
        "epic": epic,
        "empty_epic": empty_epic,
        "in_epic": make("In epic", parent=epic),
        "task": task,
        "sub_task": make("Child of a task", parent=task),
        "untyped": Issue.objects.create(name="Untyped", project=project, workspace=workspace),
    }


def _board_queryset(project):
    queryset = annotate_issue_board_qs(Issue.issue_objects.filter(project=project))
    return issue_queryset_grouper(queryset=queryset, group_by="epic_id", sub_group_by=None)


@pytest.mark.unit
@pytest.mark.django_db
def test_epic_id_is_the_parent_only_when_the_parent_is_an_epic(epic_board):
    rows = issue_on_results(_board_queryset(epic_board["project"]), "epic_id", None)
    epic_ids = {row["name"]: row["epic_id"] for row in rows}

    assert epic_ids["In epic"] == epic_board["epic"].id
    assert epic_ids["Child of a task"] is None
    assert epic_ids["Plain parent"] is None
    assert epic_ids["Untyped"] is None
    assert epic_ids["Epic A"] is None


@pytest.mark.unit
@pytest.mark.django_db
def test_epic_group_values_list_every_project_epic_and_none(epic_board, workspace):
    other_project = Project.objects.create(name="Other", identifier="OTHER", workspace=workspace)
    epic_type = IssueType.objects.get(workspace=workspace, is_epic=True)
    Issue.objects.create(name="Elsewhere", project=other_project, workspace=workspace, type=epic_type)

    values = issue_group_values("epic_id", workspace.slug, project_id=epic_board["project"].id)

    assert values[-1] == "None"
    assert set(values[:-1]) == {epic_board["epic"].id, epic_board["empty_epic"].id}


@pytest.mark.unit
@pytest.mark.django_db
def test_grouped_paginator_buckets_work_items_by_epic(epic_board, workspace):
    project = epic_board["project"]
    paginator = GroupedOffsetPaginator(
        queryset=_board_queryset(project),
        group_by_field_name="epic_id",
        group_by_fields=issue_group_values("epic_id", workspace.slug, project_id=project.id),
        count_filter=None,
        order_by="-created_at",
        on_results=lambda issues: issue_on_results(issues, "epic_id", None),
    )
    result = paginator.get_result(limit=50)
    groups = paginator.process_results(paginator.on_results(result.results))

    assert [row["name"] for row in groups[str(epic_board["epic"].id)]["results"]] == ["In epic"]
    assert groups[str(epic_board["epic"].id)]["total_results"] == 1
    assert groups[str(epic_board["empty_epic"].id)] == {"results": [], "total_results": 0}
    assert {row["name"] for row in groups["None"]["results"]} == {
        "Epic A",
        "Epic B",
        "Plain parent",
        "Child of a task",
        "Untyped",
    }
    assert groups["None"]["total_results"] == 5


@pytest.mark.unit
@pytest.mark.django_db
def test_epic_group_filter_matches_one_group(epic_board):
    issues = Issue.issue_objects.filter(project=epic_board["project"])

    in_epic = issues.filter(hierarchy_filters_q({"epic": str(epic_board["epic"].id)}))
    assert [issue.name for issue in in_epic] == ["In epic"]

    # a non-epic parent is not an epic group
    assert not issues.filter(epic_group_q(str(epic_board["task"].id))).exists()
    assert not issues.filter(epic_group_q("not-a-uuid")).exists()

    without_epic = issues.filter(hierarchy_filters_q({"epic": "None"}))
    assert {issue.name for issue in without_epic} == {
        "Epic A",
        "Epic B",
        "Plain parent",
        "Child of a task",
        "Untyped",
    }
    assert hierarchy_filters_q({}) == hierarchy_filters_q({"epic": ""})


@pytest.mark.unit
@pytest.mark.django_db
def test_children_of_an_archived_epic_are_grouped_under_none(epic_board, workspace):
    project, epic = epic_board["project"], epic_board["epic"]
    Issue.objects.filter(pk=epic.pk).update(archived_at=timezone.now())

    rows = issue_on_results(_board_queryset(project), "epic_id", None)
    assert {row["name"]: row["epic_id"] for row in rows}["In epic"] is None
    assert epic.id not in issue_group_values("epic_id", workspace.slug, project_id=project.id)

    issues = Issue.issue_objects.filter(project=project)
    assert issues.filter(epic_group_q("None"), name="In epic").exists()
    assert not issues.filter(epic_group_q(str(epic.id))).exists()
