"""
Generates a printable PNG sheet with ALL 6 bottom-face ArUco markers (DICT_4X4_50)
— 2 Water (ID 0, 1), 2 Sunlight (ID 2, 3), 2 Fertilizer (ID 4, 5) —
with generous white quiet-zone borders and cut guides.

Install:
    pip install opencv-contrib-python

Run:
    python generate_markers.py
"""

import cv2
import numpy as np

MARKERS = [
    (0, "ID 0: WATER #1 (Blue)"),
    (1, "ID 1: WATER #2 (Blue)"),
    (2, "ID 2: SUNLIGHT #1 (Yellow)"),
    (3, "ID 3: SUNLIGHT #2 (Yellow)"),
    (4, "ID 4: FERTILIZER #1 (Brown)"),
    (5, "ID 5: FERTILIZER #2 (Brown)"),
]


def main():
    aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    marker_px = 420
    tile_px = 600
    margin = (tile_px - marker_px) // 2

    cols, rows = 3, 2
    gap_x, gap_y = 44, 96
    sheet_w = cols * tile_px + (cols + 1) * gap_x
    sheet_h = rows * tile_px + (rows + 1) * gap_y + 110
    sheet = np.full((sheet_h, sheet_w, 3), 255, dtype=np.uint8)

    cv2.putText(
        sheet,
        "Houseplant Lab — 6 Printable Bottom-Face ArUco Markers (DICT_4X4_50) | Keep White Borders!",
        (44, 62),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.92,
        (30, 30, 30),
        2,
    )

    for idx, (mid, caption) in enumerate(MARKERS):
        r = idx // cols
        c = idx % cols
        marker_img = cv2.aruco.generateImageMarker(aruco_dict, mid, marker_px)
        marker_bgr = cv2.cvtColor(marker_img, cv2.COLOR_GRAY2BGR)

        x0 = gap_x + c * (tile_px + gap_x)
        y0 = 110 + r * (tile_px + gap_y)

        cv2.rectangle(sheet, (x0, y0), (x0 + tile_px, y0 + tile_px), (185, 185, 185), 2)
        sheet[y0 + margin : y0 + margin + marker_px, x0 + margin : x0 + margin + marker_px] = marker_bgr

        cv2.putText(
            sheet,
            caption,
            (x0 + 18, y0 + tile_px + 44),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.78,
            (40, 40, 40),
            2,
        )

    out_path = "printable_aruco_6cubes.png"
    cv2.imwrite(out_path, sheet)
    print(f"Saved {out_path} ({sheet_w}x{sheet_h}px). Print at 100% scale and keep white borders!")


if __name__ == "__main__":
    main()
