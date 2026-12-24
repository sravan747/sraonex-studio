import { PropType } from '../types/previs';

export type AssetCategoryId =
  | 'all'
  | 'grip'
  | 'living'
  | 'kitchen'
  | 'office'
  | 'decor'
  | 'stage'
  | 'exterior'
  | 'primitives';

export interface PropAssetDef {
  propType: PropType;
  label: string;
  category: Exclude<AssetCategoryId, 'all'>;
  defaultColor: string;
}

export const ASSET_CATEGORIES: { id: AssetCategoryId; label: string }[] = [
  { id: 'all', label: 'All (112)' },
  { id: 'primitives', label: '3D Primitives' },
  { id: 'grip', label: 'Cinema Grip' },
  { id: 'living', label: 'Living' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'office', label: 'Bed & Office' },
  { id: 'decor', label: 'Decor & Music' },
  { id: 'stage', label: 'Stage & Arch' },
  { id: 'exterior', label: 'Vehicles & Ext' },
];

export const PROP_ASSET_CATALOG: PropAssetDef[] = [
  // 1. Cinema Grip & Rigging (12)
  { propType: 'dolly_track', label: 'Dolly Track', category: 'grip', defaultColor: '#94a3b8' },
  { propType: 'dolly_curved', label: 'Curved Track', category: 'grip', defaultColor: '#94a3b8' },
  { propType: 'jib_crane', label: 'Jib Crane', category: 'grip', defaultColor: '#334155' },
  { propType: 'c_stand', label: 'C-Stand Grip', category: 'grip', defaultColor: '#cbd5e1' },
  { propType: 'neg_flag', label: 'Neg Fill 4x4', category: 'grip', defaultColor: '#111827' },
  { propType: 'bounce_board', label: 'Bounce Board', category: 'grip', defaultColor: '#f8fafc' },
  { propType: 'diffusion_frame', label: 'Silk Frame 8x8', category: 'grip', defaultColor: '#e2e8f0' },
  { propType: 'apple_box', label: 'Apple Box', category: 'grip', defaultColor: '#8d5b3e' },
  { propType: 'sandbag', label: 'Sandbag', category: 'grip', defaultColor: '#27272a' },
  { propType: 'clapperboard', label: 'Director Slate', category: 'grip', defaultColor: '#18181b' },
  { propType: 'monitor_cart', label: 'Video Village', category: 'grip', defaultColor: '#1f2937' },
  { propType: 'truss_tower', label: 'Lighting Truss', category: 'grip', defaultColor: '#9ca3af' },

  // 2. Living & Lounge (16)
  { propType: 'sofa', label: '3-Seat Sofa', category: 'living', defaultColor: '#475569' },
  { propType: 'sectional_sofa', label: 'L-Sectional', category: 'living', defaultColor: '#3f4754' },
  { propType: 'chair', label: 'Accent Chair', category: 'living', defaultColor: '#6b7280' },
  { propType: 'armchair', label: 'Lounge Chair', category: 'living', defaultColor: '#7c4a34' },
  { propType: 'coffee_table', label: 'Coffee Table', category: 'living', defaultColor: '#7c5338' },
  { propType: 'side_table', label: 'Side Table', category: 'living', defaultColor: '#85583a' },
  { propType: 'tv_console', label: 'Media Console', category: 'living', defaultColor: '#5c402c' },
  { propType: 'flatscreen_tv', label: 'Cinema Display', category: 'living', defaultColor: '#111827' },
  { propType: 'fireplace', label: 'Fireplace', category: 'living', defaultColor: '#64748b' },
  { propType: 'bookshelf', label: 'Bookshelf', category: 'living', defaultColor: '#6b4226' },
  { propType: 'area_rug', label: 'Area Rug', category: 'living', defaultColor: '#7f4f45' },
  { propType: 'floor_plant', label: 'Potted Ficus', category: 'living', defaultColor: '#166534' },
  { propType: 'curtain_drape', label: 'Window Drape', category: 'living', defaultColor: '#cbd5e1' },
  { propType: 'ottoman', label: 'Ottoman Pouf', category: 'living', defaultColor: '#4b5563' },
  { propType: 'standing_mirror', label: 'Floor Mirror', category: 'living', defaultColor: '#94a3b8' },
  { propType: 'upright_piano', label: 'Upright Piano', category: 'living', defaultColor: '#1c1917' },

  // 3. Kitchen & Dining (14)
  { propType: 'table', label: 'Dining Table', category: 'kitchen', defaultColor: '#7c5338' },
  { propType: 'dining_chair', label: 'Dining Chair', category: 'kitchen', defaultColor: '#6b442c' },
  { propType: 'kitchen_island', label: 'Kitchen Island', category: 'kitchen', defaultColor: '#475569' },
  { propType: 'counter', label: 'Sink Counter', category: 'kitchen', defaultColor: '#3f4754' },
  { propType: 'fridge', label: 'Refrigerator', category: 'kitchen', defaultColor: '#cbd5e1' },
  { propType: 'stove_oven', label: 'Range Oven', category: 'kitchen', defaultColor: '#94a3b8' },
  { propType: 'bar_stool', label: 'Bar Stool', category: 'kitchen', defaultColor: '#374151' },
  { propType: 'microwave', label: 'Microwave', category: 'kitchen', defaultColor: '#1f2937' },
  { propType: 'espresso_machine', label: 'Espresso Rig', category: 'kitchen', defaultColor: '#9ca3af' },
  { propType: 'dining_booth', label: 'Diner Booth', category: 'kitchen', defaultColor: '#991b1b' },
  { propType: 'wine_rack', label: 'Wine Rack', category: 'kitchen', defaultColor: '#6b4226' },
  { propType: 'kitchen_cabinet', label: 'Wall Cabinet', category: 'kitchen', defaultColor: '#e2e8f0' },
  { propType: 'kitchen_bin', label: 'Steel Bin', category: 'kitchen', defaultColor: '#94a3b8' },
  { propType: 'water_cooler', label: 'Water Cooler', category: 'kitchen', defaultColor: '#e5e7eb' },

  // 4. Bedroom & Office (14)
  { propType: 'bed', label: 'Queen Bed', category: 'office', defaultColor: '#785038' },
  { propType: 'single_bed', label: 'Single Bed', category: 'office', defaultColor: '#785038' },
  { propType: 'nightstand', label: 'Nightstand', category: 'office', defaultColor: '#6b442c' },
  { propType: 'wardrobe', label: 'Wardrobe', category: 'office', defaultColor: '#64412c' },
  { propType: 'dresser', label: 'Chest Dresser', category: 'office', defaultColor: '#785038' },
  { propType: 'desk', label: 'Studio Desk', category: 'office', defaultColor: '#7c5338' },
  { propType: 'office_chair', label: 'Swivel Chair', category: 'office', defaultColor: '#27272a' },
  { propType: 'dual_monitor', label: 'Dual Displays', category: 'office', defaultColor: '#111827' },
  { propType: 'laptop', label: 'Laptop Prop', category: 'office', defaultColor: '#94a3b8' },
  { propType: 'filing_cabinet', label: 'File Cabinet', category: 'office', defaultColor: '#64748b' },
  { propType: 'conference_table', label: 'Board Table', category: 'office', defaultColor: '#5c3c28' },
  { propType: 'whiteboard', label: 'Whiteboard', category: 'office', defaultColor: '#f8fafc' },
  { propType: 'printer', label: 'Office Copier', category: 'office', defaultColor: '#d1d5db' },
  { propType: 'server_rack', label: 'Server Rack', category: 'office', defaultColor: '#111827' },

  // 5. Decor, Lamps & Music (16)
  { propType: 'table_lamp', label: 'Table Lamp', category: 'decor', defaultColor: '#f59e0b' },
  { propType: 'floor_lamp', label: 'Arc Floor Lamp', category: 'decor', defaultColor: '#d97706' },
  { propType: 'art_easel', label: 'Painter Easel', category: 'decor', defaultColor: '#8d5b3e' },
  { propType: 'coat_rack', label: 'Coat Stand', category: 'decor', defaultColor: '#52341e' },
  { propType: 'speaker_tower', label: 'Studio Monitor', category: 'decor', defaultColor: '#18181b' },
  { propType: 'guitar_stand', label: 'Guitar Stand', category: 'decor', defaultColor: '#b45309' },
  { propType: 'drum_kit', label: 'Drum Kit', category: 'decor', defaultColor: '#991b1b' },
  { propType: 'microphone_stand', label: 'Boom Mic Stand', category: 'decor', defaultColor: '#334155' },
  { propType: 'vase_pedestal', label: 'Gallery Plinth', category: 'decor', defaultColor: '#e2e8f0' },
  { propType: 'wall_clock', label: 'Studio Clock', category: 'decor', defaultColor: '#1e293b' },
  { propType: 'suitcase', label: 'Travel Case', category: 'decor', defaultColor: '#7c2d12' },
  { propType: 'cardboard_box', label: 'Moving Box', category: 'decor', defaultColor: '#b08968' },
  { propType: 'safe_vault', label: 'Steel Safe', category: 'decor', defaultColor: '#334155' },
  { propType: 'podium', label: 'Speech Podium', category: 'decor', defaultColor: '#6b442c' },
  { propType: 'trophy_case', label: 'Display Case', category: 'decor', defaultColor: '#475569' },
  { propType: 'arcade_cabinet', label: 'Arcade Machine', category: 'decor', defaultColor: '#1e3a8a' },

  // 6. Architecture & Stage (14)
  { propType: 'pillar', label: 'Round Pillar', category: 'stage', defaultColor: '#cbd5e1' },
  { propType: 'concrete_column', label: 'Square Column', category: 'stage', defaultColor: '#64748b' },
  { propType: 'stairs', label: 'Staircase', category: 'stage', defaultColor: '#785038' },
  { propType: 'spiral_stairs', label: 'Spiral Stairs', category: 'stage', defaultColor: '#334155' },
  { propType: 'glass_partition', label: 'Glass Wall', category: 'stage', defaultColor: '#bae6fd' },
  { propType: 'railing', label: 'Safety Rail', category: 'stage', defaultColor: '#94a3b8' },
  { propType: 'stage_truss', label: 'Overhead Truss', category: 'stage', defaultColor: '#9ca3af' },
  { propType: 'acoustic_panel', label: 'Acoustic Wall', category: 'stage', defaultColor: '#334155' },
  { propType: 'crate', label: 'Wood Crate', category: 'stage', defaultColor: '#713f12' },
  { propType: 'pallet', label: 'Cargo Pallet', category: 'stage', defaultColor: '#8d5b3e' },
  { propType: 'steel_barrel', label: 'Metal Drum', category: 'stage', defaultColor: '#1d4ed8' },
  { propType: 'barrier_fence', label: 'Crowd Barrier', category: 'stage', defaultColor: '#f59e0b' },
  { propType: 'scaffolding', label: 'Scaffold Tower', category: 'stage', defaultColor: '#64748b' },
  { propType: 'green_screen', label: 'Chroma Screen', category: 'stage', defaultColor: '#16a34a' },

  // 7. Exterior, Nature & Vehicles (18)
  { propType: 'car', label: 'Picture Sedan', category: 'exterior', defaultColor: '#b91c1c' },
  { propType: 'suv', label: 'Cinema SUV', category: 'exterior', defaultColor: '#1e293b' },
  { propType: 'sports_car', label: 'Sports Coupe', category: 'exterior', defaultColor: '#d97706' },
  { propType: 'pickup_truck', label: 'Pickup Truck', category: 'exterior', defaultColor: '#1d4ed8' },
  { propType: 'motorcycle', label: 'Motorcycle', category: 'exterior', defaultColor: '#dc2626' },
  { propType: 'bicycle', label: 'Road Bicycle', category: 'exterior', defaultColor: '#0f766e' },
  { propType: 'bus_stop', label: 'Bus Shelter', category: 'exterior', defaultColor: '#475569' },
  { propType: 'bench', label: 'Park Bench', category: 'exterior', defaultColor: '#785038' },
  { propType: 'tree', label: 'Oak Tree', category: 'exterior', defaultColor: '#166534' },
  { propType: 'pine_tree', label: 'Pine Tree', category: 'exterior', defaultColor: '#14532d' },
  { propType: 'bush', label: 'Garden Bush', category: 'exterior', defaultColor: '#15803d' },
  { propType: 'hedge', label: 'Trimmed Hedge', category: 'exterior', defaultColor: '#166534' },
  { propType: 'fire_hydrant', label: 'Fire Hydrant', category: 'exterior', defaultColor: '#dc2626' },
  { propType: 'mailbox', label: 'Post Mailbox', category: 'exterior', defaultColor: '#1d4ed8' },
  { propType: 'traffic_cone', label: 'Traffic Cone', category: 'exterior', defaultColor: '#ea580c' },
  { propType: 'dumpster', label: 'Alley Dumpster', category: 'exterior', defaultColor: '#166534' },
  { propType: 'picnic_table', label: 'Picnic Table', category: 'exterior', defaultColor: '#7c5338' },
  { propType: 'streetlight', label: 'Streetlight', category: 'exterior', defaultColor: '#334155' },

  // 8. Blender Primitives (8)
  { propType: 'primitive_box', label: 'Cube', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_sphere', label: 'UV Sphere', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_cylinder', label: 'Cylinder', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_cone', label: 'Cone', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_torus', label: 'Torus', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_capsule', label: 'Capsule', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_plane', label: 'Plane', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'primitive_ring', label: 'Ring Disc', category: 'primitives', defaultColor: '#94a3b8' },
  { propType: 'blender_model', label: 'Imported Mesh', category: 'primitives', defaultColor: '#cbd5e1' },
];
