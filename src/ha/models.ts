// The parts of Home Assistant's responses that the app reads.
// Field names match the WebSocket API.

/** The state attributes that the app reads. Each device type has its own; an entity holds only some of them. */
export interface EntityAttributes {
  friendly_name?: string;
  entity_picture?: string;
  /** The icon that the user or the integration set, such as "mdi:sofa". */
  icon?: string;
  /** Bit flags. Their meaning depends on the device type. */
  supported_features?: number;
  // Lights. Brightness runs from 0 to 255. Home Assistant sends null for a light that is off.
  supported_color_modes?: string[];
  brightness?: number | null;
  color_temp_kelvin?: number | null;
  min_color_temp_kelvin?: number;
  max_color_temp_kelvin?: number;
  // Blinds. Positions and tilts run from 0 to 100.
  current_position?: number;
  current_tilt_position?: number;
  open_tilt_position?: number;
  closed_tilt_positions?: number[];
  // Thermostats.
  current_temperature?: number | null;
  temperature?: number | null;
  hvac_action?: string;
  min_temp?: number;
  max_temp?: number;
}

/** One entity from the state list, such as a scene, a person or a light. */
export interface EntityState {
  entity_id: string;
  state: string;
  attributes: EntityAttributes;
}

/** One area (room) from `config/area_registry/list`. */
export interface AreaEntry {
  area_id: string;
  name: string;
}

/** One entity from `config/entity_registry/list`. */
export interface EntityEntry {
  entity_id: string;
  area_id: string | null;
  device_id: string | null;
  hidden_by: string | null;
  disabled_by: string | null;
  /** "config" or "diagnostic" for an entity that is a setting or a reading of a device, not the device itself. */
  entity_category: string | null;
}

/** One device from `config/device_registry/list`. An entity with no area of its own takes its device's area. */
export interface DeviceEntry {
  id: string;
  area_id: string | null;
}
