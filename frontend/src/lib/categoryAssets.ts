export interface CategoryVisualMeta {
  slug: string;
  imagePath: string;
  alt: string;
}

export const CATEGORY_VISUALS: Record<string, CategoryVisualMeta> = {
  potholes: {
    slug: "potholes",
    imagePath: "/images/hazard-categories/potholes.jpg",
    alt: "Deep pothole on an urban Nigerian roadway",
  },
  "flooding-waterlogging": {
    slug: "flooding-waterlogging",
    imagePath: "/images/hazard-categories/flooding-waterlogging.jpg",
    alt: "Flooded urban road with vehicles navigating standing water",
  },
  "road-erosion-surface-damage": {
    slug: "road-erosion-surface-damage",
    imagePath: "/images/hazard-categories/road-erosion-surface-damage.jpg",
    alt: "Eroded road surface with broken asphalt and standing water",
  },
  "bridge-structural-damage": {
    slug: "bridge-structural-damage",
    imagePath: "/images/hazard-categories/bridge-structural-damage.jpg",
    alt: "Collapsed roadbed and structural shoulder failure marked with barriers",
  },
  "road-obstructions": {
    slug: "road-obstructions",
    imagePath: "/images/hazard-categories/road-obstructions.jpg",
    alt: "Fallen tree obstructing a roadway",
  },
};

export function getCategoryVisual(slug: string): CategoryVisualMeta {
  return (
    CATEGORY_VISUALS[slug] ?? {
      slug,
      imagePath: "/images/hazard-categories/potholes.jpg",
      alt: "Road hazard category illustration",
    }
  );
}
