"""
DT2140 Houseplant Lab — 6-Cube Multi-Marker Under-Box ArUco Detector
--------------------------------------------------------------------
Supports 2 physical cubes per resource (6 total) staying on top of the transparent box
throughout a day, plus automatic Night Box-Clear detection when all cubes are removed!

Marker ID mapping (DICT_4X4_50):
    ID 0 -> water      (Blue Cube #1)
    ID 1 -> water      (Blue Cube #2)
    ID 2 -> sunlight   (Yellow Cube #1)
    ID 3 -> sunlight   (Yellow Cube #2)
    ID 4 -> fertilizer (Brown Cube #1)
    ID 5 -> fertilizer (Brown Cube #2)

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
    2: "sunlight",
    3: "sunlight",
    4: "fertilizer",
    5: "fertilizer",
}

RESOURCE_COLORS_BGR = {
    "water": (235, 130, 45),
    "sunlight": (40, 200, 245),
    "fertilizer": (62, 91, 141),
}


def main():
    parser = argparse.ArgumentParser(description="Houseplant Lab 6-Cube Under-Box ArUco Detector")
    parser.add_argument("--hub", default="http://localhost:3000", help="Hub base URL (e.g. http://192.168.3.22:3000)")
    parser.add_argument("--cam", type=int, default=1, help="Camera index (0 = laptop built-in, 1 = phone/USB webcam)")
    parser.add_argument("--stable-frames", type=int, default=5, help="Consecutive frames needed before triggering a new cube")
    parser.add_argument("--clear-sec", type=float, default=0.8, help="Empty-box duration before sending /api/box/cleared")
    parser.add_argument("--flip", action="store_true", help="Horizontally flip camera image if mirrored")
    args = parser.parse_args()

    aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    aruco_params = cv2.aruco.DetectorParameters()
    detector = cv2.aruco.ArucoDetector(aruco_dict, aruco_params)

    cap = cv2.VideoCapture(args.cam)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open camera index {args.cam}")

    print(f"[ArUco] Camera {args.cam} opened. Hub: {args.hub}")
    print("[ArUco] 6-Cube Mapping: 0-1=Water, 2-3=Sunlight, 4-5=Fertilizer | Press 'q' to quit.")

    # Multi-cube state tracking
    frame_streaks = {}       # marker_id -> consecutive visible frames
    active_on_box = set()    # marker_ids already sent & currently resting on box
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

        # Update per-marker stability counters
        for m in list(frame_streaks.keys()):
            if m not in visible_ids:
                frame_streaks[m] = 0

        for m in visible_ids:
            frame_streaks[m] = frame_streaks.get(m, 0) + 1
            # Trigger ONCE when a NEW cube appears stably on the box (earlier cubes may stay on the box!)
            if frame_streaks[m] >= args.stable_frames and m not in active_on_box:
                resource = MARKER_TO_RESOURCE[m]
                active_on_box.add(m)
                had_cubes_on_box = True
                empty_since = None
                try:
                    resp = requests.post(
                        f"{args.hub.rstrip('/')}/api/cube",
                        json={"resource": resource, "markerId": m, "source": "sensor"},
                        timeout=1.5,
                    )
                    last_status_msg = f"PLACED ID {m} ({resource.upper()}) -> HTTP {resp.status_code}"
                    print(f"[ArUco] {last_status_msg}")
                except Exception as exc:
                    last_status_msg = f"POST /api/cube FAILED: {exc}"
                    print(f"[ArUco] {last_status_msg}")

        # Nighttime Box-Clear Detection: when ALL cubes are lifted off the transparent box!
        if len(visible_ids) == 0:
            if had_cubes_on_box:
                if empty_since is None:
                    empty_since = now
                elif (now - empty_since) >= args.clear_sec:
                    active_on_box.clear()
                    had_cubes_on_box = False
                    empty_since = None
                    try:
                        resp = requests.post(
                            f"{args.hub.rstrip('/')}/api/box/cleared",
                            json={"source": "sensor"},
                            timeout=1.5,
                        )
                        last_status_msg = f"BOX CLEARED (Night Reset) -> HTTP {resp.status_code}"
                        print(f"[ArUco] {last_status_msg}")
                    except Exception as exc:
                        last_status_msg = f"POST /api/box/cleared FAILED: {exc}"
                        print(f"[ArUco] {last_status_msg}")
        else:
            empty_since = None

        # Calibration HUD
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
