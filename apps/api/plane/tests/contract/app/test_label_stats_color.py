# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Label stats alias `labels__color` as `color`, which is also a field on Issue."""

from datetime import timedelta
from unittest.mock import patch

import pytest
from django.utils import timezone

from plane.db.models import (
    Cycle,
    CycleIssue,
    Estimate,
    EstimatePoint,
    Issue,
    IssueLabel,
    Label,
    Module,
    ModuleIssue,
    Project,
    ProjectMember,
    State,
)

pytestmark = [pytest.mark.contract, pytest.mark.django_db]


@pytest.fixture
def labelled_project(workspace, create_user):
    """A project with point estimates and two labelled, colored, estimated work items."""
    project = Project.objects.create(name="Label stats", identifier="LST", workspace=workspace)
    ProjectMember.objects.create(project=project, workspace=workspace, member=create_user, role=20, is_active=True)
    state = State.objects.create(name="Todo", group="unstarted", project=project, workspace=workspace)
    estimate = Estimate.objects.create(name="Points", type="points", project=project, workspace=workspace)
    point = EstimatePoint.objects.create(estimate=estimate, value="3", project=project, workspace=workspace)
    project.estimate = estimate
    project.save()
    label = Label.objects.create(name="Hardware", color="#112233", project=project, workspace=workspace)
    issues = []
    for index in range(2):
        issue = Issue.objects.create(
            name=f"Work item {index}",
            color="#aabbcc",
            project=project,
            workspace=workspace,
            state=state,
            estimate_point=point,
        )
        IssueLabel.objects.create(label=label, issue=issue, project=project, workspace=workspace)
        issues.append(issue)
    return {"project": project, "label": label, "issues": issues}


@pytest.fixture
def finished_cycle(workspace, create_user, labelled_project):
    project = labelled_project["project"]
    cycle = Cycle.objects.create(
        name="Finished",
        project=project,
        workspace=workspace,
        owned_by=create_user,
        start_date=timezone.now() - timedelta(days=5),
        end_date=timezone.now() - timedelta(days=1),
    )
    for issue in labelled_project["issues"]:
        CycleIssue.objects.create(cycle=cycle, issue=issue, project=project, workspace=workspace)
    return cycle


def _url(workspace, project, path):
    return f"/api/workspaces/{workspace.slug}/projects/{project.id}/{path}"


def _assert_label_stats(data, label):
    for key, total, expected in (
        ("distribution", "total_issues", 2),
        ("estimate_distribution", "total_estimates", 6),
    ):
        labels = list(data[key]["labels"])
        assert len(labels) == 1
        assert labels[0]["label_name"] == "Hardware"
        assert labels[0]["color"] == "#112233"
        assert str(labels[0]["label_id"]) == str(label.id)
        assert labels[0][total] == expected


@pytest.mark.parametrize("archived", [False, True])
def test_module_label_stats_with_point_estimates(session_client, workspace, labelled_project, archived):
    project = labelled_project["project"]
    module = Module.objects.create(
        name="Module", project=project, workspace=workspace, archived_at=timezone.now() if archived else None
    )
    for issue in labelled_project["issues"]:
        ModuleIssue.objects.create(module=module, issue=issue, project=project, workspace=workspace)

    path = "archived-modules" if archived else "modules"
    response = session_client.get(_url(workspace, project, f"{path}/{module.id}/"))

    assert response.status_code == 200
    _assert_label_stats(response.data, labelled_project["label"])


def test_archived_cycle_label_stats(session_client, workspace, labelled_project, finished_cycle):
    finished_cycle.archived_at = timezone.now()
    finished_cycle.save()

    response = session_client.get(_url(workspace, labelled_project["project"], f"archived-cycles/{finished_cycle.id}/"))

    assert response.status_code == 200
    _assert_label_stats(response.data, labelled_project["label"])


def test_cycle_transfer_snapshots_label_stats(session_client, workspace, create_user, labelled_project, finished_cycle):
    project = labelled_project["project"]
    next_cycle = Cycle.objects.create(
        name="Next",
        project=project,
        workspace=workspace,
        owned_by=create_user,
        start_date=timezone.now(),
        end_date=timezone.now() + timedelta(days=5),
    )

    with patch("plane.utils.cycle_transfer_issues.issue_activity.delay"):
        response = session_client.post(
            _url(workspace, project, f"cycles/{finished_cycle.id}/transfer-issues/"),
            {"new_cycle_id": str(next_cycle.id)},
            format="json",
        )

    assert response.status_code == 200, response.data
    finished_cycle.refresh_from_db()
    _assert_label_stats(finished_cycle.progress_snapshot, labelled_project["label"])
    assert CycleIssue.objects.filter(cycle=next_cycle).count() == 2
