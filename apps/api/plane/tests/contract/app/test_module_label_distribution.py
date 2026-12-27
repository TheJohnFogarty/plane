# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import pytest

from plane.db.models import Issue, IssueLabel, Label, Module, ModuleIssue, Project, ProjectMember, State


@pytest.mark.contract
@pytest.mark.django_db
def test_module_details_preserves_label_color_and_counts(session_client, workspace, create_user):
    project = Project.objects.create(name="Module labels", identifier="MLB", workspace=workspace)
    ProjectMember.objects.create(project=project, workspace=workspace, member=create_user, role=20, is_active=True)
    state = State.objects.create(name="Todo", group="unstarted", project=project, workspace=workspace)
    module = Module.objects.create(name="Label distribution", project=project, workspace=workspace)
    label = Label.objects.create(name="Hardware", color="#112233", project=project, workspace=workspace)
    for index in range(2):
        issue = Issue.objects.create(
            name=f"Work item {index}", color="#aabbcc", project=project, workspace=workspace, state=state
        )
        ModuleIssue.objects.create(module=module, issue=issue, project=project, workspace=workspace)
        IssueLabel.objects.create(label=label, issue=issue, project=project, workspace=workspace)

    response = session_client.get(f"/api/workspaces/{workspace.slug}/projects/{project.id}/modules/{module.id}/")

    assert response.status_code == 200
    distribution = response.data["distribution"]["labels"]
    assert len(distribution) == 1
    assert distribution[0]["label_name"] == "Hardware"
    assert distribution[0]["color"] == "#112233"
    assert str(distribution[0]["label_id"]) == str(label.id)
    assert distribution[0]["total_issues"] == 2
    assert distribution[0]["pending_issues"] == 2
    assert distribution[0]["completed_issues"] == 0
