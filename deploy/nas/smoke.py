"""Exercise a disposable NAS container without touching the user's configuration."""
import json
import os
import pathlib
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

image = sys.argv[1] if len(sys.argv) > 1 else "nas-clash-party"
token = secrets.token_hex(24)


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


def api(path, body=None, status=200, key=token):
    req = urllib.request.Request(
        base + path,
        headers={"Authorization": "Bearer " + key},
        data=json.dumps(body).encode() if body is not None else None,
    )
    try:
        response = urllib.request.urlopen(req, timeout=35)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        assert response.status == status, (path, response.status, response.read())
        return json.load(response)


def ready():
    global base
    base = "http://" + docker("port", container, "9090/tcp") + "/"
    for _ in range(50):
        try:
            api("version")
            return
        except (OSError, AssertionError):
            time.sleep(0.2)
    raise RuntimeError("Mihomo failed to start")


with tempfile.TemporaryDirectory() as folder:
    template = pathlib.Path(__file__).with_name("config.example.yaml").read_text()
    pathlib.Path(folder, "config.yaml").write_text(
        template.replace("WEB_SECRET", token).replace("PROXY_PASSWORD", secrets.token_hex(16))
    )
    container = docker("run", "-d", "--user", f"{os.getuid()}:{os.getgid()}",
                       "-p", "127.0.0.1::9090", "-v", folder + ":/data", image)
    try:
        ready()
        api("party", key="wrong", status=401)
        api("party", dict(action="add", name="bad", content="proxies: []"), status=400)
        assert not api("party")["profiles"]
        sample = "proxies: [{name: LocalTest, type: http, server: 127.0.0.1, port: 8181}]"
        api("party", dict(action="add", name="test", content=sample))
        active = api("party")["active"]
        assert active and "LocalTest" in api("proxies")["proxies"]
        api("party", dict(action="override", value="- DOMAIN,example.org,DIRECT"))
        api("party", dict(action="override", value="- UNKNOWN,broken,DIRECT"), status=400)
        assert api("rules")["rules"][0]["payload"] == "example.org"
        api("party", dict(action="mode", mode="global"))
        api("party", dict(action="options", dns=True, sniff=True,
                          level="warning", servers=["1.1.1.1"]))
        docker("restart", container)
        ready()
        assert api("configs")["mode"] == "global"
        assert api("party")["options"]["sniff"]
        assert api("party")["active"] == active
        assert api("rules")["rules"][0]["payload"] == "example.org"
        api("party", dict(action="use", id=""))
        api("party", dict(action="remove", id=active))
        assert not api("party")["profiles"]
        print("NAS smoke tests passed")
    finally:
        docker("rm", "-f", container)
