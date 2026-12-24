//! Pure geometry and mask helpers for the overlay; unit-testable without Win32.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct WorkArea {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct WindowSize {
    pub width: i32,
    pub height: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct WindowPoint {
    pub x: i32,
    pub y: i32,
}

/// Tests one alpha byte in the current frame mask using the cursor position
/// relative to the pet window's client origin. Coordinates at the far edges
/// are outside the window because Win32 client pixels are half-open.
pub fn sample_mask(
    mask: &[u8],
    mask_width: u32,
    mask_height: u32,
    rel_x: i32,
    rel_y: i32,
    window_width: u32,
    window_height: u32,
    threshold: u8,
) -> bool {
    if mask_width == 0
        || mask_height == 0
        || window_width == 0
        || window_height == 0
        || rel_x < 0
        || rel_y < 0
        || rel_x >= window_width as i32
        || rel_y >= window_height as i32
        || mask.len() != (mask_width as usize).saturating_mul(mask_height as usize)
    {
        return false;
    }

    let column = ((rel_x as u64 * mask_width as u64) / window_width as u64) as usize;
    let row = ((rel_y as u64 * mask_height as u64) / window_height as u64) as usize;
    let column = column.min(mask_width as usize - 1);
    let row = row.min(mask_height as usize - 1);
    mask[row * mask_width as usize + column] >= threshold
}

/// Bottom-right placement inside a monitor work area with a right/bottom
/// margin. If the work area is too small, the top-left corner wins so the pet
/// never disappears beyond the right/bottom edge.
pub fn place_window(work: WorkArea, size: WindowSize, margin: i32) -> WindowPoint {
    let max_x = work.right - size.width - margin;
    let max_y = work.bottom - size.height - margin;
    WindowPoint {
        x: max_x.max(work.left),
        y: max_y.max(work.top),
    }
}

/// Whether any part of a saved window rectangle is inside the virtual desktop.
pub fn intersects_virtual_desktop(
    window: WindowPoint,
    size: WindowSize,
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
) -> bool {
    if size.width <= 0 || size.height <= 0 || right <= left || bottom <= top {
        return false;
    }
    window.x < right
        && window.x + size.width > left
        && window.y < bottom
        && window.y + size.height > top
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn samples_top_left_origin_mask_at_cursor_position() {
        // 3 x 2 alpha mask: only the middle top pixel and bottom-right are solid.
        let mask = [0, 255, 0, 0, 0, 200];
        assert!(sample_mask(&mask, 3, 2, 1, 0, 3, 2, 16));
        assert!(!sample_mask(&mask, 3, 2, 0, 0, 3, 2, 16));
        assert!(sample_mask(&mask, 3, 2, 2, 1, 3, 2, 200));
        assert!(!sample_mask(&mask, 3, 2, 2, 1, 3, 2, 201));
    }

    #[test]
    fn scales_mask_coordinates_to_physical_window_size() {
        let mask = [0, 0, 0, 0, 255, 0, 0, 0, 0]; // center cell of 3x3
        assert!(sample_mask(&mask, 3, 3, 500, 500, 1000, 1000, 16));
        assert!(!sample_mask(&mask, 3, 3, 100, 500, 1000, 1000, 16));
    }

    #[test]
    fn rejects_out_of_window_or_malformed_masks() {
        let mask = [255, 255, 255, 255];
        assert!(!sample_mask(&mask, 3, 2, 0, 0, 100, 100, 16));
        assert!(!sample_mask(&mask, 2, 2, -1, 0, 2, 2, 16));
        assert!(!sample_mask(&mask, 2, 2, 2, 0, 2, 2, 16));
        assert!(!sample_mask(&mask, 2, 2, 0, 0, 0, 0, 16));
        assert!(!sample_mask(&[], 0, 0, 0, 0, 10, 10, 16));
    }

    #[test]
    fn places_window_at_bottom_right_of_primary_work_area() {
        let work = WorkArea {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1040,
        };
        let point = place_window(
            work,
            WindowSize {
                width: 380,
                height: 540,
            },
            24,
        );
        assert_eq!(point, WindowPoint { x: 1516, y: 476 });
    }

    #[test]
    fn places_window_correctly_on_a_negative_coordinate_monitor() {
        let work = WorkArea {
            left: -1920,
            top: 0,
            right: 0,
            bottom: 1040,
        };
        let point = place_window(
            work,
            WindowSize {
                width: 380,
                height: 540,
            },
            24,
        );
        assert_eq!(point, WindowPoint { x: -404, y: 476 });
    }

    #[test]
    fn clamps_oversized_windows_to_work_area_origin() {
        let work = WorkArea {
            left: 10,
            top: 20,
            right: 300,
            bottom: 400,
        };
        let point = place_window(
            work,
            WindowSize {
                width: 380,
                height: 540,
            },
            24,
        );
        assert_eq!(point, WindowPoint { x: 10, y: 20 });
    }

    #[test]
    fn detects_saved_positions_visible_on_any_monitor() {
        let size = WindowSize {
            width: 380,
            height: 540,
        };
        assert!(intersects_virtual_desktop(
            WindowPoint { x: -400, y: 400 },
            size,
            -1920,
            0,
            1920,
            1080
        ));
        assert!(!intersects_virtual_desktop(
            WindowPoint { x: 5000, y: 400 },
            size,
            -1920,
            0,
            1920,
            1080
        ));
        assert!(!intersects_virtual_desktop(
            WindowPoint { x: 0, y: 0 },
            WindowSize {
                width: 0,
                height: 1
            },
            -1920,
            0,
            1920,
            1080
        ));
    }
}
