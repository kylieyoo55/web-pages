// Original K-Table menu (migrated from the Lovable/Supabase seed).
// Used as the fallback menu and by `npm run seed:menu` to fill Firestore.
export type MenuItem = {
  id: string;
  position: number;
  category: string;
  name: string;
  price: string;
  spice: string;
  dietary: string[];
  image: string;
  description: string;
  soldOut: boolean;
  /** "Chef's pick" badge; also shown in Chef's picks on the homepage. */
  featured?: boolean;
  /** "New" badge. */
  newDish?: boolean;
  /** "Popular" (best seller) badge. */
  popular?: boolean;
};

export const MENU_SEED: MenuItem[] = [
  {
    id: "crispy-mandu",
    position: 0,
    category: "Starters & Sides",
    name: "Crispy Mandu (6 pcs)",
    price: "$14 NZD",
    spice: "Mild",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=800&q=80",
    description:
      "Golden pan-fried Korean pork and vegetable dumplings (gun-mandu) served with savoury soy-vinegar dipping sauce.",
    soldOut: false,
  },
  {
    id: "kimchi-pancake",
    position: 1,
    category: "Starters & Sides",
    name: "Kimchi Pancake",
    price: "$20 NZD",
    spice: "Medium",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Korean_pancake-Haemul_kimchijeon-01.jpg/500px-Korean_pancake-Haemul_kimchijeon-01.jpg",
    description:
      "Crispy round Korean kimchi jeon pancake loaded with aged kimchi and fresh spring onions.",
    soldOut: false,
  },
  {
    id: "korean-corn-dog",
    position: 2,
    category: "Starters & Sides",
    name: "Korean Corn Dog",
    price: "$9 NZD",
    spice: "Mild",
    dietary: [],
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/CornDog.jpg/500px-CornDog.jpg",
    description:
      "Crispy golden Korean street-style corn dog on a stick lightly dusted with sugar and finished with ketchup and mustard.",
    soldOut: false,
  },
  {
    id: "tteokbokki",
    position: 3,
    category: "Starters & Sides",
    name: "Tteokbokki (Original Spicy or Creamy Rosé)",
    price: "$20 NZD",
    spice: "Mild Rosé / Spicy",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=800&q=80",
    description:
      "Chewy cylindrical Korean rice cakes simmered in your choice of classic glossy gochujang sauce or creamy rosé sauce.",
    soldOut: false,
  },
  {
    id: "kfc-original",
    position: 4,
    category: "Korean Fried Chicken",
    name: "Original Crispy KFC",
    price: "Half $23 / Full $38",
    spice: "Mild",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&q=80",
    description:
      "Golden crispy double-fried bare Korean fried chicken (boneless or bone-in) served with house pickled radish.",
    soldOut: false,
  },
  {
    id: "kfc-yangnyeom",
    position: 5,
    category: "Korean Fried Chicken",
    name: "Sweet & Spicy Yangnyeom KFC",
    price: "Half $23 / Full $38",
    spice: "Medium",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80",
    description:
      "Double-fried crispy chicken coated in glossy red sweet-and-spicy gochujang glaze and toasted sesame seeds.",
    soldOut: false,
  },
  {
    id: "kfc-soy-garlic",
    position: 6,
    category: "Korean Fried Chicken",
    name: "Soy Garlic KFC",
    price: "Half $23 / Full $38",
    spice: "Mild",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=800&q=80",
    description:
      "Crunchy fried chicken brushed with rich, dark glossy aged soy and roasted garlic glaze.",
    soldOut: false,
  },
  {
    id: "kfc-honey-butter",
    position: 7,
    category: "Korean Fried Chicken",
    name: "Honey Butter KFC",
    price: "Half $23 / Full $38",
    spice: "Mild",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg/500px-Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg",
    description: "Golden crispy Korean fried chicken glazed in sweet, fragrant honey butter.",
    soldOut: false,
  },
  {
    id: "beef-bulgogi-rice",
    position: 8,
    category: "Mains & Rice Bowls",
    name: "Beef Bulgogi on Rice",
    price: "$24 NZD",
    spice: "Mild",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg/500px-Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg",
    description:
      "Thinly sliced sweet-savoury soy-marinated Korean beef bulgogi stir-fried with onions and mushrooms over steamed rice.",
    soldOut: false,
  },
  {
    id: "jeyuk-bokkeum",
    position: 9,
    category: "Mains & Rice Bowls",
    name: "Jeyuk Bokkeum (Spicy Pork BBQ)",
    price: "$24 NZD",
    spice: "Spicy",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Jeyuk-bokkeum%2C_Korean_food_02.jpg/500px-Jeyuk-bokkeum%2C_Korean_food_02.jpg",
    description:
      "Smoky, spicy gochujang-marinated sliced pork belly stir-fried with vegetables and served with steamed rice.",
    soldOut: false,
  },
  {
    id: "classic-bibimbap",
    position: 10,
    category: "Mains & Rice Bowls",
    name: "Classic Bibimbap",
    price: "$24 NZD",
    spice: "Mild / Spicy on side",
    dietary: ["V"],
    image:
      "https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=800&q=80",
    description:
      "Warm rice bowl topped with colourful seasoned vegetables, fried egg, and gochujang. Choice of Beef, Chicken, or Tofu.",
    soldOut: false,
  },
  {
    id: "japchae",
    position: 11,
    category: "Mains & Rice Bowls",
    name: "Japchae",
    price: "$23 NZD",
    spice: "Mild",
    dietary: ["GF", "V"],
    image:
      "https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80",
    description:
      "Glossy Korean sweet potato glass noodles stir-fried with crisp vegetables, mushrooms, and sesame-soy seasoning.",
    soldOut: false,
  },
  {
    id: "kimchi-jjigae",
    position: 12,
    category: "Soups & Stews",
    name: "Kimchi Jjigae",
    price: "$24 NZD",
    spice: "Spicy",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Gimchi-jjigae_1.jpg/500px-Gimchi-jjigae_1.jpg",
    description:
      "Bubbling aged kimchi, pork, and tofu stew served hot in a traditional earthenware ttukbaegi pot with steamed rice.",
    soldOut: false,
  },
  {
    id: "ttukbaegi-bulgogi",
    position: 13,
    category: "Soups & Stews",
    name: "Beef Bulgogi Hotpot (Ttukbaegi Bulgogi)",
    price: "$25 NZD",
    spice: "Mild",
    dietary: [],
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Ttukbaegi-bulgogi.jpg/500px-Ttukbaegi-bulgogi.jpg",
    description:
      "Sweet-savoury marinated beef, sweet potato glass noodles, and vegetables simmered in broth with steamed rice.",
    soldOut: false,
  },
  {
    id: "k-table-lunch-combo",
    position: 14,
    category: "Lunch Combo",
    name: "K-Table Lunch Combo (11:30 AM – 2:30 PM)",
    price: "$19 NZD",
    spice: "Mild",
    dietary: [],
    image:
      "https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=800&q=80",
    description:
      "Mini rice bowl (choice of Beef Bulgogi or Soy Garlic Chicken) served with 2 pcs Crispy Mandu and a soft drink.",
    soldOut: false,
  },
  {
    id: "korean-soft-drinks",
    position: 15,
    category: "Drinks",
    name: "Korean Soft Drinks (Milkis, Crushed Pear Juice, Aloe Vera)",
    price: "$4.50 NZD",
    spice: "Mild",
    dietary: ["GF", "V"],
    image:
      "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80",
    description:
      "Chilled Korean canned favourites: creamy Milkis yogurt soda, sweet Crushed Pear Juice, or refreshing Aloe Vera.",
    soldOut: false,
  },
  {
    id: "sparkling-sodas-iced-tea",
    position: 16,
    category: "Drinks",
    name: "Sparkling Sodas & Iced Tea (Coke, Sprite, Lemon Iced Tea)",
    price: "$4.00 NZD",
    spice: "Mild",
    dietary: ["GF", "V"],
    image:
      "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
    description: "Ice-cold Coke, Coke No Sugar, Sprite, or freshly chilled Lemon Iced Tea.",
    soldOut: false,
  },
  {
    id: "chamisul-soju",
    position: 17,
    category: "Alcohol & Cocktails",
    name: "Chamisul Soju (Original / Fresh / Grape / Peach)",
    price: "$16.00 NZD",
    spice: "Mild",
    dietary: ["GF", "V"],
    image:
      "https://images.unsplash.com/photo-1776241954969-55025a3f26ff?auto=format&fit=crop&w=800&q=80",
    description:
      "Chilled 360ml bottle (Dine-in 18+). Choice of Original, Fresh, Green Grape, or Peach.",
    soldOut: false,
  },
  {
    id: "korean-barley-tea",
    position: 18,
    category: "Drinks",
    name: "Korean Roasted Barley Tea (Pot)",
    price: "$5.00 NZD",
    spice: "Mild",
    dietary: ["V"],
    image: "https://upload.wikimedia.org/wikipedia/commons/0/09/Boricha_%28barley_tea%29.jpg",
    description:
      "Warm, nutty roasted Korean boricha barley tea served by the pot—caffeine-free and soothing.",
    soldOut: false,
  },
];
