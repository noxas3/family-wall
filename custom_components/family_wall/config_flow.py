"""Adds Family Wall from Settings > Devices & services. The real setup is in the panel."""

from homeassistant.config_entries import ConfigFlow

from . import DOMAIN


class FamilyWallFlow(ConfigFlow, domain=DOMAIN):
    """One click to add. There is nothing to fill in here."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Family Wall", data={})
