"""Run the exact shipped actions with the native HA engine and synthetic states only."""
import asyncio
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta
import tempfile
import yaml
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.script import Script, async_validate_actions_config

ROOT = Path("/repo/everywhere/home-assistant")
SENSOR = "sensor.toolya_synthetic_meter"
class Loader(yaml.SafeLoader):
    pass
Loader.add_constructor("!input", lambda loader, node: {"__input__": loader.construct_scalar(node)})

def read(name):
    return yaml.load((ROOT / name).read_text(), Loader=Loader)

manual = read("Toolya-Meter-Snapshot-1.0.yaml")
daily = read("Toolya-Meter-Daily-1.0.yaml")
assert manual["blueprint"]["domain"] == "script"
assert daily["blueprint"]["domain"] == "automation"
assert daily["initial_state"] is False
assert daily["triggers"] == [{"trigger":"time","at":{"__input__":"report_time"}}]
assert manual["sequence"] == daily["actions"]
assert [list(s) for s in manual["sequence"]] == [["variables"],["variables"],["action","data"]]
assert manual["sequence"][-1]["action"] == "persistent_notification.create"

def replace(obj, inputs):
    if isinstance(obj, dict):
        if set(obj) == {"__input__"}:
            return inputs[obj["__input__"]]
        return {k: replace(v, inputs) for k,v in obj.items()}
    if isinstance(obj, list):
        return [replace(x, inputs) for x in obj]
    return obj

async def main():
    with tempfile.TemporaryDirectory() as tmp:
        hass = HomeAssistant(tmp)
        # Intercept the single allowed local action; do not write persistent notifications.
        calls = []
        @callback
        def capture(call):
            calls.append(dict(call.data))
        hass.services.async_register("persistent_notification", "create", capture)
        await hass.async_start()
        async def run(kind, raw, unit, device, state_class="total_increasing", report_age=None):
            if raw is None:
                hass.states.async_remove(SENSOR)
            else:
                hass.states.async_set(SENSOR, raw, {"unit_of_measurement":unit,"device_class":device,"state_class":state_class})
                if report_age is not None:
                    # Synthetic state only: set report timestamp, not measurement timestamp.
                    hass.states.get(SENSOR).last_reported = datetime.now(timezone.utc) - timedelta(seconds=report_age)
            calls.clear()
            actions = replace(manual["sequence"], {"meter_sensor":SENSOR,"meter_kind":kind})
            sequence = await async_validate_actions_config(hass, cv.SCRIPT_SCHEMA(actions))
            await Script(hass, sequence, "Toolya test", "script").async_run()
            assert len(calls) == 1, calls
            msg = calls[0]["message"]
            assert calls[0]["notification_id"] == "toolya_meter_sensor_toolya_synthetic_meter"
            result = json.loads(msg.splitlines()[-1])
            assert SENSOR not in msg and "http" not in msg
            return result
        try:
            for kind, raw, unit, device in [("electricity","125.5","kWh","energy"),("water","0","m³","water"),("gas","42.75","m³","gas")]:
                result=await run(kind,raw,unit,device)
                assert result["status"]=="ok", result
                assert result["value"]==float(raw)
                assert result["unit"]==("kWh" if kind=="electricity" else "m3")
                assert result["kind"]==kind
                assert result["date"]==result["reported_at_utc"][:10]
                print("Native action: valid",kind,result["value"])
            for kind,raw,unit,device,cls,age,expected in [
                ("electricity",None,"kWh","energy","total",None,"unavailable_or_invalid"),
                ("electricity","unknown","kWh","energy","total",None,"unavailable_or_invalid"),
                ("electricity","unavailable","kWh","energy","total",None,"unavailable_or_invalid"),
                ("electricity","NaN","kWh","energy","total",None,"unavailable_or_invalid"),
                ("electricity","inf","kWh","energy","total",None,"unavailable_or_invalid"),
                ("electricity","-1","kWh","energy","total",None,"invalid_range"),
                ("water","1000000001","m³","water","total",None,"invalid_range"),
                ("electricity","125","W","power","measurement",None,"wrong_sensor_type_or_unit"),
                ("gas","125","m³","water","total",None,"wrong_sensor_type_or_unit"),
                ("gas","125","m³","gas","measurement",None,"wrong_sensor_type_or_unit"),
                ("electricity","125","kWh","energy","total",90000,"stale_or_future_report"),
                ("electricity","125","kWh","energy","total",-3600,"stale_or_future_report"),
                ("other","125","kWh","energy","total",None,"invalid_kind"),
            ]:
                result=await run(kind,raw,unit,device,cls,age)
                assert result == {"status":expected},result
                print("Native action: rejected",expected)
            print("Native HA action engine: 16 cases passed; daily sequence identical; no external actions.")
        finally:
            await hass.async_stop()
asyncio.run(main())
