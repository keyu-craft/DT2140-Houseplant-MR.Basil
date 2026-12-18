"""
DT2140 Houseplant Lab — 6-Cube Multi-Marker Under-Box ArUco Detector
--------------------------------------------------------------------
Unified Resource Naming (6 Physical Cubes — 2 of each):
    ID 0 -> water     (Blue Cube #1)
    ID 1 -> water     (Blue Cube #2)
    ID 2 -> light     (Yellow Cube #1)
    ID 3 -> light     (Yellow Cube #2)
    ID 4 -> nutrients (Brown Cube #1)
    ID 5 -> nutrients (Brown Cube #2)

Install:
    pip install opencv-contrib-python requests

Run:
    python detect_cubes.py --hub http://localhost:3000 --cam 1
"""

import argparse
import time
import cv2
import requests

MARKER_TO_RESOURCE = {
    0: "water",
    1: "water",
    2: "light",
    3: "light",
    4: "nutrients",
    5: "nutrients",
}


def main():
    parser = argparse.ArgumentParser(description="Houseplant Lab 6-Cube Under-Box ArUco Detector")
    parser.add_argument("--hub", default="http://localhost:3000", help="Local Hub base URL")
    parser.add_argument("--cloud-room", default="", help="Send directly to Vercel Cloud Sync room (e.g. dt2140g12) over HTTPS port 443!")
    parser.add_argument("--cam", type=int, default=1, help="Camera index (0 = laptop, 1 = phone/USB)")
    parser.add_argument("--stable-frames", type=int, default=5, help="Consecutive frames needed before triggering")
    parser.add_argument("--clear-sec", type=float, default=0.8, help="Empty-box duration before sending /api/box/cleared")
    parser.add_argument("--unlatch-sec", type=float, default=1.5, help="Seconds a removed cube must stay gone before it can trigger again")
    parser.add_argument("--flip", action="store_true", help="Horizontally flip camera image if mirrored")
    args = parser.parse_args()

    def send_event(endpoint, body):
        if args.cloud_room:
            url = f"https://ntfy.sh/houseplant_mrbasil_{args.cloud_room}"
            return requests.post(url, json={"event": "action", "endpoint": endpoint, "body": body}, timeout=2.0)
        return requests.post(f"{args.hub.rstrip('/')}{endpoint}", json=body, timeout=1.5)

    aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    aruco_params = cv2.aruco.DetectorParameters()
    detector = cv2.aruco.ArucoDetector(aruco_dict, aruco_params)

    cap = cv2.VideoCapture(args.cam)
    if not cap.isOpened():
        # On macOS, first-time camera permission dialog appears asynchronously; wait briefly and retry.
        print("[ArUco] Waiting for macOS camera permission (click 'Allow' if prompted)...")
        for _ in range(15):
            time.sleep(0.5)
            cap.release()
            cap = cv2.VideoCapture(args.cam)
            if cap.isOpened():
                break
    if not cap.isOpened():
        raise RuntimeError(
            f"Could not open camera index {args.cam}. "
            "On macOS: open System Settings -> Privacy & Security -> Camera -> enable Terminal, then retry."
        )

    target_desc = f"Cloud Room '{args.cloud_room}' (https://mrbasil.vercel.app)" if args.cloud_room else args.hub
    print(f"[ArUco] Camera {args.cam} opened. Target: {target_desc}")
    print("[ArUco] 6-Cube Mapping: 0-1=Water, 2-3=Light, 4-5=Nutrients | Press 'q' to quit.")

    frame_streaks = {}
    active_on_box = set()
    missing_since = {}
    had_cubes_on_box = False
    empty_since = None
    last_status_msg = "Box empty — waiting for first cube..."

    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.02)
            continue

        if args.flip:
            frame = cv2.flip(frame, 1)

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        corners, ids, _ = detector.detectMarkers(gray)

        now = time.time()
        visible_ids = set()

        if ids is not None and len(ids) > 0:
            cv2.aruco.drawDetectedMarkers(frame, corners, ids)
            for mid in ids.flatten():
                m = int(mid)
                if m in MARKER_TO_RESOURCE:
                    visible_ids.add(m)

        for m in list(frame_streaks.keys()):
            if m not in visible_ids:
                frame_streaks[m] = 0

        for m in list(active_on_box):
            if m in visible_ids:
                missing_since.pop(m, None)
            else:
                if m not in missing_since:
                    missing_since[m] = now
                elif (now - missing_since[m]) >= args.unlatch_sec:
                    active_on_box.discard(m)
                    missing_since.pop(m, None)

        for m in visible_ids:
            missing_since.pop(m, None)
            frame_streaks[m] = frame_streaks.get(m, 0) + 1
            if frame_streaks[m] >= args.stable_frames and m not in active_on_box:
                resource = MARKER_TO_RESOURCE[m]
                active_on_box.add(m)
                had_cubes_on_box = True
                empty_since = None
                try:
                    resp = send_event("/api/cube", {"resource": resource, "markerId": m, "source": "sensor"})
                    last_status_msg = f"PLACED ID {m} ({resource.upper()}) -> HTTP {resp.status_code}"
                    print(f"[ArUco] {last_status_msg}")
                except Exception as exc:
                    last_status_msg = f"POST /api/cube FAILED: {exc}"
                    print(f"[ArUco] {last_status_msg}")

        if len(visible_ids) == 0:
            if had_cubes_on_box:
                if empty_since is None:
                    empty_since = now
                elif (now - empty_since) >= args.clear_sec:
                    active_on_box.clear()
                    missing_since.clear()
                    had_cubes_on_box = False
                    empty_since = None
                    try:
                        resp = send_event("/api/box/cleared", {"source": "sensor"})
                        last_status_msg = f"BOX CLEARED (Night Reset) -> HTTP {resp.status_code}"
                        print(f"[ArUco] {last_status_msg}")
                    except Exception as exc:
                        last_status_msg = f"POST /api/box/cleared FAILED: {exc}"
                        print(f"[ArUco] {last_status_msg}")
        else:
            empty_since = None

        vis_str = (
            ", ".join(f"ID{m}:{MARKER_TO_RESOURCE[m]}" for m in sorted(visible_ids))
            if visible_ids
            else "None (Empty Box)"
        )
        active_str = ", ".join(str(m) for m in sorted(active_on_box)) or "none"
        cv2.rectangle(frame, (0, 0), (frame.shape[1], 88), (20, 24, 22), -1)
        cv2.putText(frame, f"Visible: {vis_str}", (14, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (235, 245, 238), 2)
        cv2.putText(frame, f"Latched on box: [{active_str}]", (14, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (150, 220, 255), 1)
        cv2.putText(frame, last_status_msg, (14, 76), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (165, 238, 185), 1)

        cv2.imshow("Houseplant Lab — 6-Cube Under-Box ArUco Detector", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
