# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Work item search must return the saved color so the parent picker can render
colored labels."""

import pytest
from rest_framework import status
from rest_framework.test import APIRequestFactory, force_authenticate

from plane.app.views.search.issue import IssueSearchEndpoint
from plane.db.models import Issue, IssueType, Project, ProjectMember, State, Workspace, WorkspaceMember


@pytest.mark.unit
def test_search_returns_saved_color(db, create_user):
    workspace = Workspace.objects.create(name="WS", slug="search-issue-ws", owner=create_user)
    WorkspaceMember.objects.create(workspace=workspace, member=create_user, role=20)
    project = Project.objects.create(name="Project", identifier="PROJ", workspace=workspace, created_by=create_user)
    ProjectMember.objects.create(project=project, member=create_user, role=20, is_active=True)
    state = State.objects.create(name="Todo", project=project, workspace=workspace, group="backlog", default=True)
    common = {"project": project, "workspace": workspace, "state": state, "created_by": create_user}
    epic_type = IssueType.objects.create(workspace=workspace, name="Epic", is_epic=True)
    colored = Issue.objects.create(name="Colored", color="#ff8800", type=epic_type, **common)
    plain = Issue.objects.create(name="Plain", **common)

    request = APIRequestFactory().get("/", {"workspace_search": "false"})
    force_authenticate(request, user=create_user)
    response = IssueSearchEndpoint.as_view()(request, slug=workspace.slug, project_id=project.id)

    assert response.status_code == status.HTTP_200_OK
    colors = {item["id"]: item["color"] for item in response.data}
    assert colors[colored.id] == "#ff8800"
    assert not colors[plain.id]
