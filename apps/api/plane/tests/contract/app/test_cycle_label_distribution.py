# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from datetime import timedelta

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
    Project,
    ProjectMember,
    State,
)


@pytest.mark.contract
@pytest.mark.django_db
@pytest.mark.parametrize("analytic_type", ["issues", "points"])
def test_cycle_analytics_preserves_label_color_and_totals(session_client, workspace, create_user, analytic_type):
    project = Project.objects.create(name="Cycle labels", identifier="CLB", workspace=workspace)
    ProjectMember.objects.create(project=project, workspace=workspace, member=create_user, role=20, is_active=True)
    state = State.objects.create(name="Todo", group="unstarted", project=project, workspace=workspace)
    estimate = Estimate.objects.create(name="Points", type="points", project=project, workspace=workspace)
    point = EstimatePoint.objects.create(estimate=estimate, value="3", project=project, workspace=workspace)
    project.estimate = estimate
    project.save()
    cycle = Cycle.objects.create(
        name="Label distribution",
        project=project,
        workspace=workspace,
        owned_by=create_user,
        start_date=timezone.now() - timedelta(days=1),
        end_date=timezone.now() + timedelta(days=1),
    )
    label = Label.objects.create(name="Hardware", color="#112233", project=project, workspace=workspace)
    for index in range(2):
        issue = Issue.objects.create(
            name=f"Work item {index}",
            color="#aabbcc",
            project=project,
            workspace=workspace,
            state=state,
            estimate_point=point,
        )
        CycleIssue.objects.create(cycle=cycle, issue=issue, project=project, workspace=workspace)
        IssueLabel.objects.create(label=label, issue=issue, project=project, workspace=workspace)

    response = session_client.get(
        f"/api/workspaces/{workspace.slug}/projects/{project.id}/cycles/{cycle.id}/analytics/?type={analytic_type}"
    )

    assert response.status_code == 200
    distribution = response.data["labels"]
    assert len(distribution) == 1
    assert distribution[0]["label_name"] == "Hardware"
    assert distribution[0]["color"] == "#112233"
    assert str(distribution[0]["label_id"]) == str(label.id)
    suffix = "estimates" if analytic_type == "points" else "issues"
    assert distribution[0][f"total_{suffix}"] == (6 if analytic_type == "points" else 2)
    assert distribution[0][f"pending_{suffix}"] == (6 if analytic_type == "points" else 2)
