# battery-reporter

Send the battery level of the tablet to Home Assistant, so that an automation can switch its charger off and on. A tablet that stays on charge all the time can wear out its battery, and the stock browser cannot read the battery level.

Tested on the Miia MT-700A: installation, restart after a reboot and reports to Home Assistant, which update the helper. The switching of a real charger is not yet verified.

## How it works

The tablet calls Home Assistant. Home Assistant never contacts the tablet.

```text
battery-reporter.sh --> webhook --> automation --+--> number helper: stores the level
     (tablet)                                    +--> switch: powers the charger or not
```

1. The script runs on the tablet as root and reads the battery level from the system every second.
2. When the level changes, it calls `http://<Home Assistant address>:8123/api/webhook/<id>?level=<level>`.
3. The webhook ID starts the automation that has it as a trigger.
4. The automation writes the level into a number helper.
5. The automation switches the charger off from 70% and on below 40%. In between, it leaves it as it is.
6. After a failed report, such as with the Wi-Fi off or Home Assistant down, the script tries again every 10 seconds until the current level arrives.
7. When the level does not change for 10 minutes, the script sends it again. This shows that the tablet is alive, and makes the automation act again on a charger switched by hand.

The script does not know the helper or the switch: only the automation does. The helper is not needed to switch the charger. It keeps the level, to show it in Home Assistant and in the dashboard and to record its history.

No access token is involved. The webhook ID works as a password, so use a long random one. Someone on your network who knows it can send false levels, which can switch the charger.

## Requirements

- A tablet with a root ADB shell and `busybox` with `wget`, as on the Miia MT-700A.
- Home Assistant reachable over HTTP. The `wget` of the tablet does not speak HTTPS.
- A switch in Home Assistant that powers the tablet charger and nothing else.
- Git Bash, and `platform-tools/adb.exe` in the repository root.

## Home Assistant

Everything is set up in the Home Assistant interface.

1. In **Settings > Devices & services > Helpers**, create a **Number** helper named `Tablet battery`, from 0 to 100, with `%` as unit and **Input field** as display mode.
2. Open the settings of the helper and copy its entity ID. Home Assistant may add the area to it, as in `input_number.hallway_tablet_battery`.
3. Create a webhook ID. It is the same one you give to the installer.

```bash
openssl rand -hex 24
```

4. Create an automation, open **Edit in YAML** from its menu and paste the following. Replace the webhook ID, the helper and the switch with yours.

```yaml
alias: Tablet charger
triggers:
  - trigger: webhook
    webhook_id: "<id>"
    allowed_methods: [GET]
    local_only: true
actions:
  - action: input_number.set_value
    target:
      entity_id: input_number.tablet_battery
    data:
      value: "{{ trigger.query.level }}"
  - choose:
      - conditions: "{{ trigger.query.level | int > 69 }}"
        sequence:
          - action: switch.turn_off
            target:
              entity_id: switch.tablet_charger
      - conditions: "{{ trigger.query.level | int(100) < 40 }}"
        sequence:
          - action: switch.turn_on
            target:
              entity_id: switch.tablet_charger
```

Saving the automation creates the webhook. There is nothing else to set up for it.

To change the thresholds, edit the two conditions. The first number is the switch-off level minus 1.

## Install

Connect the tablet with USB and run the installer from the repository root with the address of your webhook. It starts the script and sends a first report.

```bash
./tools/battery-reporter/install.sh "http://<Home Assistant address>:8123/api/webhook/<id>"
```

If you have multiple devices, set `ANDROID_SERIAL` first. To use another copy of ADB, set `ADB` to its path.

The installer keeps the address in `/data/local/battery-reporter.url`, copies the script to `/system/xbin/battery-reporter.sh` and adds a marked block to `/system/etc/install-recovery.sh` to start it at boot. It can live beside [navbar-hider](../navbar-hider/README.md).

## Check

1. The helper in Home Assistant shows the level of the tablet. The installer only checks that Home Assistant answers, which it also does for an unknown webhook ID.
2. In the dashboard settings, type the entity ID of the helper as the battery entity of the Tablet tab. The level appears below it.
3. Unplug the USB cable, or the tablet may keep charging from the computer.

To send a report at once:

```bash
./platform-tools/adb.exe shell '/system/bin/sh /system/xbin/battery-reporter.sh once'
```

## Uninstall

```bash
./tools/battery-reporter/uninstall.sh
```

## If the reports stop

The helper keeps the last level. If the tablet stops reporting while the charger is off, switch it on by hand in Home Assistant. A tablet that has already shut down may also need its power button.

To have Home Assistant do it, add this automation. It switches the charger on when the automation above has not run for 30 minutes. Replace `automation.tablet_charger` and the switch with yours.

```yaml
alias: Tablet charger safeguard
triggers:
  - trigger: time_pattern
    minutes: "/10"
conditions:
  - condition: template
    value_template: >
      {% set last = state_attr('automation.tablet_charger', 'last_triggered') %}
      {{ last is none or now() - last > timedelta(minutes=30) }}
actions:
  - action: switch.turn_on
    target:
      entity_id: switch.tablet_charger
```
