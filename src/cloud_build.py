"""Build a separate authenticated page without demo data."""

from pathlib import Path

src = Path(__file__).resolve().parent
head = (src / "app_head.html").read_text()
head = head.replace(
    "<body>", '<body class="locked">' + (src / "cloud.html").read_text()
)
bar = '<div id="account"><b id="who"></b><button id="sync" aria-live="polite"></button><button id="trash">回收站</button><button id="logout">退出</button></div>'
head = head.replace('<header class="topbar">', bar + '<header class="topbar">')
body = (
    (src / "app_body.js").read_text().split("<script>", 1)[1].split("</script>", 1)[0]
)
body = body.replace("__ITEMS__", "[]").replace("__CHECKS__", "[]")
body = body.replace("location.reload();", "refreshCloud();")
script = (src / "sync.js").read_text() + "\n" + (src / "cloud.js").read_text()
html = (
    head
    + "<script>\nfunction launch(localStorage,refreshCloud){\n"
    + body
    + "\n}\n"
    + script
    + "\n</script></body></html>"
)

import hashlib, base64

code = html.split("<script>", 1)[1].split("</script>", 1)[0]
digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
policy = f"""<meta http-equiv="Content-Security-Policy" content="script-src 'sha256-{digest}'; object-src 'none'; base-uri 'none'; form-action 'self'">"""
(src.parent / "backend/cloud.html").write_text(
    html.replace("<head>", "<head>" + policy)
)
