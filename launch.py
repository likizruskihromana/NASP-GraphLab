import sys
import socket
import threading
import webbrowser

import uvicorn


def main():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        server = uvicorn.Server(
            uvicorn.Config("backend.main:app", host="127.0.0.1", port=port)
        )

        def open_app():
            if server.started:
                url = f"http://127.0.0.1:{port}"
                print(url, flush=True)
                if "--no-browser" not in sys.argv:
                    webbrowser.open(url)
            elif not server.should_exit:
                threading.Timer(0.15, open_app).start()

        timer = threading.Timer(0.15, open_app)
        timer.daemon = True
        timer.start()
        server.run(sockets=[listener])


if __name__ == "__main__":
    main()
