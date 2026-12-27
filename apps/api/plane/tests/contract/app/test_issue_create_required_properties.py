import pytest

from plane.db.models import (
    Issue,
    IssueProperty,
    IssuePropertyOption,
    IssueType,
    Project,
    ProjectIssueType,
    ProjectMember,
    State,
)
from plane.db.models.issue_property import IssuePropertyType
from plane.utils.issue_property import get_issue_property_values_map


@pytest.mark.contract
@pytest.mark.django_db
def test_create_requires_and_atomically_persists_manufacturing_properties(
    session_client, workspace, create_user, monkeypatch
):
    from plane.app.views.issue import base

    for task in (base.issue_activity, base.model_activity, base.issue_description_version_task):
        monkeypatch.setattr(task, "delay", lambda *args, **kwargs: None)
    project = Project.objects.create(
        name="Manufacturing", identifier="MFG", workspace=workspace, is_issue_type_enabled=True
    )
    ProjectMember.objects.create(project=project, workspace=workspace, member=create_user, role=20, is_active=True)
    State.objects.create(name="Todo", group="unstarted", project=project, workspace=workspace, default=True)
    issue_type = IssueType.objects.create(workspace=workspace, name="Part", is_active=True, is_default=True)
    ProjectIssueType.objects.create(project=project, workspace=workspace, issue_type=issue_type, is_default=True)
    properties = {}
    for name, kind in [
        ("Material", IssuePropertyType.DROPDOWN),
        ("Designer", IssuePropertyType.TEXT),
        ("Quantity", IssuePropertyType.NUMBER),
    ]:
        properties[name] = IssueProperty.objects.create(
            project=project, workspace=workspace, issue_type=issue_type, name=name, property_type=kind, is_required=True
        )
    option = IssuePropertyOption.objects.create(
        project=project, workspace=workspace, property=properties["Material"], name="Aluminum"
    )
    url = f"/api/workspaces/{workspace.slug}/projects/{project.id}/issues/"
    payload = {"name": "Manufactured part", "type_id": str(issue_type.id)}
    rejected = session_client.post(url, payload, format="json")
    assert rejected.status_code == 400
    assert set(rejected.data["errors"]) == {str(p.id) for p in properties.values()}
    assert not Issue.objects.filter(project=project).exists()

    values = {
        str(properties["Material"].id): str(option.id),
        str(properties["Designer"].id): "QA",
        str(properties["Quantity"].id): 2,
    }
    created = session_client.post(url, {**payload, "property_values": values}, format="json")
    assert created.status_code == 201, created.data
    issue = Issue.objects.get(project=project)
    assert str(issue.id) == str(created.data["id"])
    assert get_issue_property_values_map(issue.id, project.id) == values
