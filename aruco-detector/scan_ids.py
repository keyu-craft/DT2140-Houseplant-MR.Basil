"""
Quick ArUco ID & Dictionary Scanner
Hold any of your 6 cubes in front of the camera to see its exact ArUco Dictionary & ID!

Run:
    python3 aruco-detector/scan_ids.py --cam 0   # 0 = Mac camera, 1 = USB/Continuity iPhone
"""

import argparse
import cv2

DICTS = {
    "DICT_4X4_50": cv2.aruco.DICT_4X4_50,
    "DICT_4X4_250": cv2.aruco.DICT_4X4_250,
    "DICT_5X5_50": cv2.aruco.DICT_5X5_50,
    "DICT_5X5_250": cv2.aruco.DICT_5X5_250,
    "DICT_6X6_50": cv2.aruco.DICT_6X6_50,
    "DICT_6X6_250": cv2.aruco.DICT_6X6_250,
    "DICT_ARUCO_ORIGINAL": cv2.aruco.DICT_ARUCO_ORIGINAL,
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cam", type=int, default=0, help="Camera index (0=Mac, 1=iPhone/USB)")
    parser.add_argument("--flip", action="store_true", help="Flip horizontally if mirrored")
    args = parser.parse_args()

    detectors = {
        name: cv2.aruco.ArucoDetector(cv2.aruco.getPredefinedDictionary(code), cv2.aruco.DetectorParameters())
        for name, code in DICTS.items()
    }

    cap = cv2.VideoCapture(args.cam)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open camera {args.cam}")

    print(f"Scanning all common ArUco dictionaries on camera {args.cam}... Press 'q' to quit.")
    last_printed = ""

    while True:
        ok, frame = cap.read()
        if not ok:
            continue
        if args.flip:
            frame = cv2.flip(frame, 1)

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        found = []
        for name, det in detectors.items():
            corners, ids, _ = det.detectMarkers(gray)
            if ids is not None and len(ids) > 0:
                cv2.aruco.drawDetectedMarkers(frame, corners, ids)
                id_list = [int(i) for i in ids.flatten()]
                found.append(f"{name}: {id_list}")
                break  # Stop at first matching dictionary

        msg = " | ".join(found) if found else "Hold an ArUco cube up to the camera..."
        if found and msg != last_printed:
            print("DETECTED ->", msg)
            last_printed = msg

        cv2.rectangle(frame, (0, 0), (frame.shape[1], 44), (20, 24, 22), -1)
        cv2.putText(frame, msg, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (140, 245, 170), 2)
        cv2.imshow("ArUco Dictionary & ID Scanner", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
