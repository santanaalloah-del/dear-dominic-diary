export type WorldDistrictId = "residential" | "old-town" | "arts" | "waterside";
export type WorldDistrict = { id: WorldDistrictId; name: string; subtitle: string; atmosphere: string; scene: string };
export type WorldPlace = { id: string; districtId: WorldDistrictId; name: string; category: string; description: string; signature: string; activities: string[]; scene: string };

export const WORLD_CATALOG_STATE = "preview" as const;
export const WORLD_CATALOG_VERSION = 1;

export const WORLD_DISTRICTS: WorldDistrict[] = [
  { id: "residential", name: "Residential Quarter", subtitle: "quiet streets, warm windows", atmosphere: "A gentle neighborhood for slow mornings and familiar corners.", scene: "residential" },
  { id: "old-town", name: "Old Town", subtitle: "bookshops, cafés & little cinemas", atmosphere: "Older façades, independent shops and places that invite you to linger.", scene: "historic" },
  { id: "arts", name: "Arts District", subtitle: "music after the afternoon", atmosphere: "Rehearsal rooms, small stages and creative spaces with their own rhythm.", scene: "creative" },
  { id: "waterside", name: "Waterside", subtitle: "green paths and open skies", atmosphere: "A slower stretch of the city for walks, sunsets and unhurried conversations.", scene: "coastal" },
];

export const WORLD_PLACES: WorldPlace[] = [
  { id: "windowseat-cafe", districtId: "residential", name: "The Windowseat Café", category: "Café", description: "A small neighborhood café with a long window, mismatched cups and a table that always seems to be free.", signature: "Cinnamon toast and the table by the glass.", activities: ["Have coffee together", "Share a pastry", "Stay for a long conversation"], scene: "cafe" },
  { id: "corner-market", districtId: "residential", name: "Corner Market", category: "Market", description: "A friendly little market for groceries, flowers and the things you remember only when you get there.", signature: "Fresh flowers near the entrance.", activities: ["Pick up groceries", "Choose flowers", "Put together dinner at home"], scene: "market" },
  { id: "paper-moon-books", districtId: "old-town", name: "Paper Moon Books", category: "Bookshop", description: "A narrow independent bookshop with creaking wooden floors and handwritten staff recommendations.", signature: "A handwritten note tucked inside selected books.", activities: ["Browse shelves", "Choose a book for each other", "Read together"], scene: "bookshop" },
  { id: "little-screen-cinema", districtId: "old-town", name: "The Little Screen", category: "Cinema", description: "A neighborhood cinema with a small lobby, velvet curtains and a short list of carefully chosen films.", signature: "The old-fashioned ticket booth.", activities: ["Choose a film", "Share popcorn", "Talk about the ending"], scene: "cinema" },
  { id: "practice-room", districtId: "arts", name: "The Practice Room", category: "Music studio", description: "A lived-in rehearsal space with instruments, cables and a little corner for unfinished songs.", signature: "A wall covered in set lists and scribbled ideas.", activities: ["Listen to a rehearsal", "Work on a song", "Take a break between takes"], scene: "studio" },
  { id: "amber-stage", districtId: "arts", name: "Amber Stage", category: "Music venue", description: "An intimate live-music room where local artists play close to the audience.", signature: "Warm stage lights and a tiny backstage corridor.", activities: ["See a live show", "Meet friends before the music", "Stay for the last song"], scene: "music-hall" },
  { id: "magnolia-garden", districtId: "waterside", name: "Magnolia Garden", category: "Garden", description: "A quiet public garden with winding paths, old trees and benches that catch the late-afternoon light.", signature: "The bench beneath the magnolia tree.", activities: ["Take a walk", "Sit together", "Bring a book and something to drink"], scene: "garden" },
  { id: "farol-promenade", districtId: "waterside", name: "Farol Promenade", category: "Waterfront", description: "An open promenade beside the water, especially beautiful when the sky begins to change.", signature: "The long view across the water at sunset.", activities: ["Walk by the water", "Watch the sunset", "Find somewhere for dinner afterward"], scene: "waterfront" },
];

export function getWorldDistrict(id: WorldDistrictId) {
  return WORLD_DISTRICTS.find((district) => district.id === id) ?? WORLD_DISTRICTS[0];
}
export function getWorldPlacesInDistrict(id: WorldDistrictId) {
  return WORLD_PLACES.filter((place) => place.districtId === id);
}
