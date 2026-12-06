export const DICOM_OFFSET_X_DESKTOP = 0;
export const DICOM_OFFSET_X_WEBXR = 0;
/** Push CT stack behind the mesh in AR (negative Z = further from viewer). */
export const DICOM_OFFSET_Z_WEBXR = -1.6;
export const MESH_OFFSET_SIDE_BY_SIDE: [number, number, number] = [0, 0, 0];
/** Center mesh in front of the CT stack in AR. */
export const MESH_OFFSET_WEBXR_CENTER: [number, number, number] = [0, 0, 0.6];
export const MESH_OFFSET_WEBXR_MESH_ONLY: [number, number, number] = [0, 1.0, 0];
export const MIN_DISTANCE = 0.18;
export const MAX_DISTANCE = 450;
