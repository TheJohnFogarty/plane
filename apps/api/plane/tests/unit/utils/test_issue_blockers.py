# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import pytest

from plane.api.serializers import IssueSerializer as PublicIssueSerializer
from plane.app.serializers import IssueCreateSerializer
from plane.db.models import Issue, IssueRelation, Project, State
from plane.utils.issue_blockers import (
    BLOCKED_COMPLETION_CODE,
    circular_blocker_ids,
    open_blocker_ids,
)
from plane.utils.state import StateDeleteError, delete_project_state

pytestmark = [pytest.mark.unit, pytest.mark.django_db]


@pytest.fixture
def project(workspace):
    return Project.objects.create(name="Blockers", identifier="BLK", workspace=workspace)


@pytest.fixture
def states(project, workspace):
    def make(name, group):
        return State.objects.create(name=name, group=group, project=project, workspace=workspace)

    return {
        "todo": make("Blk Todo", "unstarted"),
        "doing": make("Blk Doing", "started"),
        "done": make("Blk Done", "completed"),
        "dropped": make("Blk Dropped", "cancelled"),
    }


@pytest.fixture
def make_issue(project, workspace, states):
    def make(name, state="todo"):
        return Issue.objects.create(name=name, project=project, workspace=workspace, state=states[state])

    return make


def block(blocked, blocker):
    return IssueRelation.objects.create(
        issue=blocked,
        related_issue=blocker,
        relation_type="blocked_by",
        project=blocked.project,
        workspace=blocked.workspace,
    )


def app_update(issue, state):
    return IssueCreateSerializer(
        issue, data={"state_id": str(state.id)}, partial=True, context={"project_id": issue.project_id}
    )


def test_blocked_work_item_cannot_be_completed(make_issue, states):
    blocker, task = make_issue("Blocker"), make_issue("Task")
    block(task, blocker)

    serializer = app_update(task, states["done"])

    assert not serializer.is_valid()
    assert serializer.errors["code"] == [BLOCKED_COMPLETION_CODE]
    assert serializer.errors["blocked_by"] == [str(blocker.id)]


def test_public_api_refuses_completing_blocked_work_item(make_issue, states):
    blocker, task = make_issue("Blocker"), make_issue("Task")
    block(task, blocker)

    serializer = PublicIssueSerializer(
        task,
        data={"state": str(states["done"].id)},
        partial=True,
        context={"project_id": task.project_id, "workspace_id": task.workspace_id},
    )

    assert not serializer.is_valid()
    assert serializer.errors["code"] == [BLOCKED_COMPLETION_CODE]


@pytest.mark.parametrize("resolved_state", ["done", "dropped"])
def test_resolved_blocker_allows_completion(make_issue, states, resolved_state):
    blocker, task = make_issue("Blocker", resolved_state), make_issue("Task")
    block(task, blocker)

    serializer = app_update(task, states["done"])

    assert serializer.is_valid(), serializer.errors
    assert open_blocker_ids(task.id) == []


def test_blocked_work_item_can_still_be_started_or_edited(make_issue, states):
    blocker, task = make_issue("Blocker"), make_issue("Task")
    block(task, blocker)

    assert app_update(task, states["doing"]).is_valid()
    rename = IssueCreateSerializer(
        task, data={"name": "Renamed"}, partial=True, context={"project_id": task.project_id}
    )
    assert rename.is_valid(), rename.errors


def test_blocking_only_restricts_the_blocked_side(make_issue, states):
    blocker, task = make_issue("Blocker"), make_issue("Task")
    block(task, blocker)

    assert app_update(blocker, states["done"]).is_valid()


def test_deleted_blocker_does_not_block(make_issue, states):
    blocker, task = make_issue("Blocker"), make_issue("Task")
    block(task, blocker)
    blocker.delete()

    assert app_update(task, states["done"]).is_valid()


def test_circular_blockers_are_detected_in_both_directions(make_issue):
    first, second, third, free = (make_issue(name) for name in ("A", "B", "C", "Free"))
    block(second, first)  # A blocks B
    block(third, second)  # B blocks C

    # A blocked by C would close the loop A -> B -> C -> A; Free is fine
    assert circular_blocker_ids(first.id, [third.id, free.id], issue_is_blocker=False) == [str(third.id)]
    # C blocking A is the same loop, requested from the other side
    assert circular_blocker_ids(third.id, [first.id, free.id], issue_is_blocker=True) == [str(first.id)]
    # the existing direction stays legal
    assert circular_blocker_ids(third.id, [first.id], issue_is_blocker=False) == []
    # a work item cannot block itself
    assert circular_blocker_ids(free.id, [free.id], issue_is_blocker=False) == [str(free.id)]


def test_state_delete_cannot_complete_blocked_work_items(make_issue, states, workspace, project):
    blocker, task = make_issue("Blocker"), make_issue("Task", "doing")
    block(task, blocker)

    with pytest.raises(StateDeleteError):
        delete_project_state(
            slug=workspace.slug,
            project_id=project.id,
            state_id=states["doing"].id,
            fallback_state_id=states["done"].id,
        )

    task.refresh_from_db()
    assert task.state_id == states["doing"].id
    assert State.objects.filter(pk=states["doing"].id).exists()
