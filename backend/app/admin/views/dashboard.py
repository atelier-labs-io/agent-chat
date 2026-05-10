from sqladmin import BaseView, expose
from starlette.responses import RedirectResponse


class DashboardView(BaseView):
    """Link do Dashboard no menu lateral"""

    name = "Dashboard"
    icon = "fa-solid fa-house"

    @expose("/dashboard", methods=["GET"])
    async def dashboard(self, request):
        return RedirectResponse(url="/admin/", status_code=302)
