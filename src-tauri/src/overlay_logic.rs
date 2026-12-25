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

/// Bounds of the solid artwork in physical px, relative to the window origin.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct VisibleBounds {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Bounding box of mask cells at/above `threshold`, projected onto the physical
/// window. The coarse mask cell extents are used, so the result is a safe
/// (slightly conservative) rectangle around the visible pet.
pub fn visible_bounds(
    mask: &[u8],
    mask_width: u32,
    mask_height: u32,
    window_width: i32,
    window_height: i32,
    threshold: u8,
) -> Option<VisibleBounds> {
    if mask_width == 0
        || mask_height == 0
        || window_width <= 0
        || window_height <= 0
        || mask.len() != (mask_width as usize).saturating_mul(mask_height as usize)
    {
        return None;
    }
    let mut min_col = mask_width;
    let mut max_col = 0;
    let mut min_row = mask_height;
    let mut max_row = 0;
    let mut found = false;
    for row in 0..mask_height {
        for col in 0..mask_width {
            if mask[(row * mask_width + col) as usize] >= threshold {
                found = true;
                min_col = min_col.min(col);
                max_col = max_col.max(col);
                min_row = min_row.min(row);
                max_row = max_row.max(row);
            }
        }
    }
    if !found {
        return None;
    }
    let project = |cell: u32, cells: u32, pixels: i32, round_up: bool| -> i32 {
        let numerator = cell as i64 * pixels as i64;
        let denominator = cells as i64;
        let value = if round_up {
            (numerator + denominator - 1) / denominator
        } else {
            numerator / denominator
        };
        value as i32
    };
    Some(VisibleBounds {
        left: project(min_col, mask_width, window_width, false),
        top: project(min_row, mask_height, window_height, false),
        right: project(max_col + 1, mask_width, window_width, true),
        bottom: project(max_row + 1, mask_height, window_height, true),
    })
}

/// Clamps a proposed window origin so the *visible pet* stays inside `desktop`,
/// rather than requiring the whole transparent window rectangle to fit. This
/// lets the dog be dragged all the way to screen edges even though the curtain
/// has large transparent margins.
pub fn clamp_window_with_visible_bounds(
    candidate: WindowPoint,
    bounds: VisibleBounds,
    desktop: WorkArea,
) -> WindowPoint {
    let clamp_axis = |value: i32, min: i32, max: i32| {
        if max >= min {
            value.clamp(min, max)
        } else {
            min
        }
    };
    WindowPoint {
        x: clamp_axis(
            candidate.x,
            desktop.left - bounds.left,
            desktop.right - bounds.right,
        ),
        y: clamp_axis(
            candidate.y,
            desktop.top - bounds.top,
            desktop.bottom - bounds.bottom,
        ),
    }
}

/// Visible pet margins within a work area for walk direction and clamping.
pub fn visible_margins(window: WindowPoint, bounds: VisibleBounds, work: WorkArea) -> (i32, i32) {
    (
        (window.x + bounds.left - work.left).max(0),
        (work.right - (window.x + bounds.right)).max(0),
    )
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

/// Extra click target (a visible reminder bubble), expressed as normalized
/// window coordinates. It only controls click-through; geometry clamps keep
/// using the pet artwork mask.
pub fn point_in_normalized_rect(rect: Option<[f64; 4]>, u: f64, v: f64) -> bool {
    match rect {
        Some([left, top, right, bottom]) => {
            left.is_finite()
                && top.is_finite()
                && right.is_finite()
                && bottom.is_finite()
                && u >= left
                && u <= right
                && v >= top
                && v <= bottom
        }
        None => false,
    }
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

    #[test]
    fn visible_bounds_project_only_cells_above_threshold() {
        let mut mask = vec![0u8; 4 * 3];
        mask[1] = 16; // row 0, col 1
        mask[2 * 4 + 2] = 200; // row 2, col 2
        assert_eq!(
            visible_bounds(&mask, 4, 3, 400, 300, 16),
            Some(VisibleBounds {
                left: 100,
                top: 0,
                right: 300,
                bottom: 300
            })
        );
        assert_eq!(
            visible_bounds(&mask, 4, 3, 400, 300, 101),
            Some(VisibleBounds {
                left: 200,
                top: 200,
                right: 300,
                bottom: 300
            })
        );
    }

    #[test]
    fn visible_bounds_reject_empty_or_malformed_masks() {
        assert_eq!(visible_bounds(&vec![0u8; 12], 4, 3, 400, 300, 16), None);
        assert_eq!(visible_bounds(&[255], 2, 2, 400, 300, 16), None);
        assert_eq!(visible_bounds(&[255, 255], 2, 1, 0, 300, 16), None);
        assert_eq!(visible_bounds(&[], 0, 0, 400, 300, 16), None);
    }

    #[test]
    fn clamps_using_visible_pet_not_transparent_window_rect() {
        let desktop = WorkArea {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1040,
        };
        let bounds = VisibleBounds {
            left: 150,
            top: 300,
            right: 320,
            bottom: 650,
        };
        // To put the pet's right edge at 1920 the window origin is 1600, so the
        // transparent 45px of window still overhang the desktop edge.
        assert_eq!(
            clamp_window_with_visible_bounds(WindowPoint { x: 4000, y: 9999 }, bounds, desktop),
            WindowPoint { x: 1600, y: 390 }
        );
        // Left: window can go to -150 so the visible pet's left reaches x=0.
        assert_eq!(
            clamp_window_with_visible_bounds(WindowPoint { x: -9999, y: -9999 }, bounds, desktop),
            WindowPoint { x: -150, y: -300 }
        );
        assert_eq!(
            visible_margins(WindowPoint { x: 1600, y: 0 }, bounds, desktop),
            (1750, 0)
        );
        assert_eq!(
            visible_margins(WindowPoint { x: -150, y: 0 }, bounds, desktop),
            (0, 1750)
        );
    }

    #[test]
    fn extra_click_rect_only_matches_inside_and_ignores_invalid_values() {
        let rect = Some([0.2, 0.1, 0.8, 0.3]);
        assert!(point_in_normalized_rect(rect, 0.2, 0.1));
        assert!(point_in_normalized_rect(rect, 0.5, 0.2));
        assert!(!point_in_normalized_rect(rect, 0.19, 0.2));
        assert!(!point_in_normalized_rect(rect, 0.5, 0.31));
        assert!(!point_in_normalized_rect(None, 0.5, 0.2));
        assert!(!point_in_normalized_rect(
            Some([f64::NAN, 0.1, 0.8, 0.3]),
            0.5,
            0.2
        ));
    }
}
