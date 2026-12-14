    const STORAGE_KEYS = {
      MENU: "ktable_editorial_menu_v1",
      REVIEWS: "ktable_editorial_reviews_v1",
      BOOKINGS: "ktable_editorial_bookings_v1",
      USER: "ktable_editorial_user_v1"
    };

    const SUPABASE_CONFIGURED = window.APP_CONFIG?.SUPABASE_CONFIGURED === true;
    const SUPABASE_URL = window.APP_CONFIG?.SUPABASE_URL || "";
    const SUPABASE_PUBLISHABLE_KEY = window.APP_CONFIG?.SUPABASE_PUBLISHABLE_KEY || "";
    const SUPABASE_AUTH_CLIENT = window.supabase?.createClient && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY
      ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
      : null;

    const DEFAULT_MENU_ITEMS = [
      // Section 01: Starters & Sides
      {
        id: "crispy-mandu",
        category: "Starters & Sides",
        name: "Crispy Mandu (6 pcs)",
        price: "$14 NZD",
        spice: "Mild",
        dietary: [],
        image: "https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=800&q=80",
        description: "Golden pan-fried Korean pork and vegetable dumplings (gun-mandu) served with savoury soy-vinegar dipping sauce."
      },
      {
        id: "kimchi-pancake",
        category: "Starters & Sides",
        name: "Kimchi Pancake",
        price: "$20 NZD",
        spice: "Medium",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Korean_pancake-Haemul_kimchijeon-01.jpg/500px-Korean_pancake-Haemul_kimchijeon-01.jpg",
        description: "Crispy round Korean kimchi jeon pancake loaded with aged kimchi and fresh spring onions."
      },
      {
        id: "korean-corn-dog",
        category: "Starters & Sides",
        name: "Korean Corn Dog",
        price: "$9 NZD",
        spice: "Mild",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/CornDog.jpg/500px-CornDog.jpg",
        description: "Crispy golden Korean street-style corn dog on a stick lightly dusted with sugar and finished with ketchup and mustard."
      },
      {
        id: "tteokbokki",
        category: "Starters & Sides",
        name: "Tteokbokki (Original Spicy or Creamy Rosé)",
        price: "$20 NZD",
        spice: "Mild Rosé / Spicy",
        dietary: [],
        image: "https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=800&q=80",
        description: "Chewy cylindrical Korean rice cakes simmered in your choice of classic glossy gochujang sauce or creamy rosé sauce."
      },

      // Section 02: Signature Korean Fried Chicken (All consistently Half $23 / Full $38)
      {
        id: "kfc-original",
        category: "Korean Fried Chicken",
        name: "Original Crispy KFC",
        price: "Half $23 / Full $38",
        spice: "Mild",
        dietary: [],
        image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&q=80",
        description: "Golden crispy double-fried bare Korean fried chicken (boneless or bone-in) served with house pickled radish."
      },
      {
        id: "kfc-yangnyeom",
        category: "Korean Fried Chicken",
        name: "Sweet & Spicy Yangnyeom KFC",
        price: "Half $23 / Full $38",
        spice: "Medium",
        dietary: [],
        image: "https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80",
        description: "Double-fried crispy chicken coated in glossy red sweet-and-spicy gochujang glaze and toasted sesame seeds."
      },
      {
        id: "kfc-soy-garlic",
        category: "Korean Fried Chicken",
        name: "Soy Garlic KFC",
        price: "Half $23 / Full $38",
        spice: "Mild",
        dietary: [],
        image: "https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=800&q=80",
        description: "Crunchy fried chicken brushed with rich, dark glossy aged soy and roasted garlic glaze."
      },
      {
        id: "kfc-honey-butter",
        category: "Korean Fried Chicken",
        name: "Honey Butter KFC",
        price: "Half $23 / Full $38",
        spice: "Mild",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg/500px-Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg",
        description: "Golden crispy Korean fried chicken glazed in sweet, fragrant honey butter."
      },

      // Section 03: Mains & Rice Bowls
      {
        id: "beef-bulgogi-rice",
        category: "Mains & Rice Bowls",
        name: "Beef Bulgogi on Rice",
        price: "$24 NZD",
        spice: "Mild",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg/500px-Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg",
        description: "Thinly sliced sweet-savoury soy-marinated Korean beef bulgogi stir-fried with onions and mushrooms over steamed rice."
      },
      {
        id: "jeyuk-bokkeum",
        category: "Mains & Rice Bowls",
        name: "Jeyuk Bokkeum (Spicy Pork BBQ)",
        price: "$24 NZD",
        spice: "Spicy",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Jeyuk-bokkeum%2C_Korean_food_02.jpg/500px-Jeyuk-bokkeum%2C_Korean_food_02.jpg",
        description: "Smoky, spicy gochujang-marinated sliced pork belly stir-fried with vegetables and served with steamed rice."
      },
      {
        id: "classic-bibimbap",
        category: "Mains & Rice Bowls",
        name: "Classic Bibimbap",
        price: "$24 NZD",
        spice: "Mild / Spicy on side",
        dietary: ["V"],
        image: "https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=800&q=80",
        description: "Warm rice bowl topped with colourful seasoned vegetables, fried egg, and gochujang. Choice of Beef, Chicken, or Tofu."
      },
      {
        id: "japchae",
        category: "Mains & Rice Bowls",
        name: "Japchae",
        price: "$23 NZD",
        spice: "Mild",
        dietary: ["GF", "V"],
        image: "https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80",
        description: "Glossy Korean sweet potato glass noodles stir-fried with crisp vegetables, mushrooms, and sesame-soy seasoning."
      },

      // Section 04: Soups & Stews
      {
        id: "kimchi-jjigae",
        category: "Soups & Stews",
        name: "Kimchi Jjigae",
        price: "$24 NZD",
        spice: "Spicy",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Gimchi-jjigae_1.jpg/500px-Gimchi-jjigae_1.jpg",
        description: "Bubbling aged kimchi, pork, and tofu stew served hot in a traditional earthenware ttukbaegi pot with steamed rice."
      },
      {
        id: "ttukbaegi-bulgogi",
        category: "Soups & Stews",
        name: "Beef Bulgogi Hotpot (Ttukbaegi Bulgogi)",
        price: "$25 NZD",
        spice: "Mild",
        dietary: [],
        image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Ttukbaegi-bulgogi.jpg/500px-Ttukbaegi-bulgogi.jpg",
        description: "Sweet-savoury marinated beef, sweet potato glass noodles, and vegetables simmered in broth with steamed rice."
      },

      // Section 05: Lunch Combo Special (11:30 AM – 2:30 PM)
      {
        id: "k-table-lunch-combo",
        category: "Lunch Combo",
        name: "K-Table Lunch Combo (11:30 AM – 2:30 PM)",
        price: "$19 NZD",
        spice: "Mild",
        dietary: [],
        image: "https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=800&q=80",
        description: "Mini rice bowl (choice of Beef Bulgogi or Soy Garlic Chicken) served with 2 pcs Crispy Mandu and a soft drink."
      },

      // Section 06: Drinks
      {
        id: "korean-soft-drinks",
        category: "Drinks",
        name: "Korean Soft Drinks (Milkis, Crushed Pear Juice, Aloe Vera)",
        price: "$4.50 NZD",
        spice: "Mild",
        dietary: ["GF", "V"],
        image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80",
        description: "Chilled Korean canned favourites: creamy Milkis yogurt soda, sweet Crushed Pear Juice, or refreshing Aloe Vera."
      },
      {
        id: "sparkling-sodas-iced-tea",
        category: "Drinks",
        name: "Sparkling Sodas & Iced Tea (Coke, Sprite, Lemon Iced Tea)",
        price: "$4.00 NZD",
        spice: "Mild",
        dietary: ["GF", "V"],
        image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
        description: "Ice-cold Coke, Coke No Sugar, Sprite, or freshly chilled Lemon Iced Tea."
      },
      {
        id: "chamisul-soju",
        category: "Drinks",
        name: "Chamisul Soju (Original / Fresh / Grape / Peach)",
        price: "$16.00 NZD",
        spice: "Mild",
        dietary: ["GF", "V"],
        image: "https://images.unsplash.com/photo-1776241954969-55025a3f26ff?auto=format&fit=crop&w=800&q=80",
        description: "Chilled 360ml bottle (Dine-in 18+). Choice of Original, Fresh, Green Grape, or Peach."
      },
      {
        id: "korean-barley-tea",
        category: "Drinks",
        name: "Korean Roasted Barley Tea (Pot)",
        price: "$5.00 NZD",
        spice: "Mild",
        dietary: ["V"],
        image: "https://upload.wikimedia.org/wikipedia/commons/0/09/Boricha_%28barley_tea%29.jpg",
        description: "Warm, nutty roasted Korean boricha barley tea served by the pot—caffeine-free and soothing."
      }
    ];

    const MENU_SECTIONS = [
      { key: "Starters & Sides", num: "01", title: "Starters & Sides" },
      { key: "Korean Fried Chicken", num: "02", title: "Signature Korean Fried Chicken" },
      { key: "Mains & Rice Bowls", num: "03", title: "Mains & Rice Bowls" },
      { key: "Soups & Stews", num: "04", title: "Soups & Stews" },
      { key: "Lunch Combo", num: "05", title: "Lunch Combo Special (11:30 AM – 2:30 PM)" },
      { key: "Drinks", num: "06", title: "Drinks" }
    ];

    const SEED_REVIEWS = [
      {
        id: "rev-seed-1",
        dishId: "kfc-soy-garlic",
        dishName: "Soy Garlic KFC",
        userName: "Liam T.",
        userEmail: "liam.t@example.co.nz",
        rating: 5,
        comment: "The Soy Garlic KFC is unbelievably crispy and glazed to perfection. Best Korean fried chicken in Auckland!",
        status: "approved",
        createdAt: "2026-12-02"
      },
      {
        id: "rev-seed-2",
        dishId: "kimchi-jjigae",
        dishName: "Kimchi Jjigae",
        userName: "Hannah M.",
        userEmail: "hannah.m@example.co.nz",
        rating: 5,
        comment: "Rich, deeply savoury aged kimchi stew bubbling in the clay pot. Comfort food at its finest.",
        status: "approved",
        createdAt: "2026-12-05"
      }
    ];

    function loadJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_) {
        return fallback;
      }
    }

    function saveJSON(key, val) {
      try {
        localStorage.setItem(key, JSON.stringify(val));
      } catch (e) {
        console.warn("Storage notice:", e);
      }
    }

    async function apiRequest(url, options = {}) {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(options.headers || {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
      return result;
    }

    let menuItems = loadJSON(STORAGE_KEYS.MENU, [...DEFAULT_MENU_ITEMS]);
    const LEGACY_DEFAULT_IMAGES = {
      "kimchi-pancake": "https://images.unsplash.com/photo-1583224964978-2257b960c3d3?auto=format&fit=crop&w=800&q=80",
      "korean-corn-dog": "https://images.unsplash.com/photo-1619740455993-9e612b1af08a?auto=format&fit=crop&w=800&q=80",
      "kfc-honey-butter": "https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&w=800&q=80",
      "beef-bulgogi-rice": "https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80",
      "jeyuk-bokkeum": "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
      japchae: "https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80",
      "kimchi-jjigae": "https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=800&q=80",
      "ttukbaegi-bulgogi": "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80",
      "k-table-lunch-combo": "https://images.unsplash.com/photo-1580651315530-69c8e0026377?auto=format&fit=crop&w=800&q=80",
      "sparkling-sodas-iced-tea": "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80",
      "chamisul-soju": "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=800&q=80",
      "korean-barley-tea": "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80"
    };
    let menuImagesUpdated = false;
    menuItems.forEach((item) => {
      const defaultItem = DEFAULT_MENU_ITEMS.find((dish) => dish.id === item.id);
      if (defaultItem && item.image === LEGACY_DEFAULT_IMAGES[item.id]) {
        item.image = defaultItem.image;
        menuImagesUpdated = true;
      }
    });
    if (menuImagesUpdated) saveJSON(STORAGE_KEYS.MENU, menuItems);
    let allReviews = loadJSON(STORAGE_KEYS.REVIEWS, [...SEED_REVIEWS]);
    let allBookings = loadJSON(STORAGE_KEYS.BOOKINGS, []);
    const localDataSnapshot = {
      menu: menuItems.map((item) => ({ ...item })),
      reviews: allReviews.map((review) => ({ ...review })),
      bookings: allBookings.map((booking) => ({ ...booking })),
    };
    let bookingOccupancy = allBookings.map((booking) => ({
      date: booking.date,
      startMins: Number(booking.startMins),
      status: booking.status,
    }));
    let currentUser = null;
    let currentAuthSession = null;

    let isAdminLoggedIn = false;
    let selectedCategoryFilter = "All";
    let selectedTimeSlot = null;
    let activeReviewDishId = null;
    let selectedStarRating = 5;
    let inlineStarRating = 5;
    let authModalMode = "login";
    let pendingBookingPayload = null;

    async function loadSiteDataFromDatabase() {
      if (!SUPABASE_CONFIGURED) return;
      try {
        const data = await apiRequest("/api/site-data");
        if (Array.isArray(data.menu) && data.menu.length) {
          menuItems = data.menu;
          saveJSON(STORAGE_KEYS.MENU, menuItems);
        }
        allReviews = Array.isArray(data.reviews) ? data.reviews : [];
        saveJSON(STORAGE_KEYS.REVIEWS, allReviews);
      } catch (error) {
        showToast(`Could not load Supabase data: ${error.message}`, "error");
      }
    }

    async function loadAdminDataFromDatabase() {
      if (!SUPABASE_CONFIGURED) return;
      await apiRequest("/api/admin/import-local", {
        method: "POST",
        body: localDataSnapshot,
      });
      const data = await apiRequest("/api/admin/data");
      menuItems = data.menu;
      allReviews = data.reviews;
      allBookings = data.bookings;
      bookingOccupancy = allBookings.map((booking) => ({
        date: booking.date,
        startMins: Number(booking.startMins),
        status: booking.status,
      }));
      saveJSON(STORAGE_KEYS.MENU, menuItems);
      if (document.getElementById("categorized-menu-container")) renderAllMenuSections();
      if (document.getElementById("inline-review-dish")) populateInlineDishSelect();
      if (document.getElementById("approved-reviews-preview")) renderApprovedReviewsPreview();
      renderTimeSlotsIfPresent();
      renderAdminDashboard();
    }

    function renderTimeSlotsIfPresent() {
      if (document.getElementById("time-slots-grid")) renderTimeSlots();
    }

    function refreshMenuAndReviewViews() {
      if (document.getElementById("category-filter-bar")) renderCategoryFilterBar();
      if (document.getElementById("categorized-menu-container")) renderAllMenuSections();
      if (document.getElementById("inline-review-dish")) populateInlineDishSelect();
      if (document.getElementById("approved-reviews-preview")) renderApprovedReviewsPreview();
    }

    // ---------------------------------------------------------
    // MENU RENDERING (4-COLUMN SQUARE PHOTO CARDS)
    // ---------------------------------------------------------
    function renderCategoryFilterBar() {
      const bar = document.getElementById("category-filter-bar");
      const pills = ["All", "Appetizers & Sides", "Korean Fried Chicken", "Mains & Rice Bowls", "Soups & Stews", "Lunch Combo", "Drinks"];
      bar.innerHTML = pills
        .map((cat) => {
          const filterKey = cat === "Appetizers & Sides" ? "Starters & Sides" : cat;
          const active = selectedCategoryFilter === filterKey;
          return `
            <button
              type="button"
              onclick="setCategoryFilter('${filterKey}')"
              class="shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all ${
                active
                  ? "bg-espresso text-ivory"
                  : "bg-white hover:bg-sand/60 text-espresso border border-cardBorder"
              }"
            >
              ${cat}
            </button>
          `;
        })
        .join("");
    }

    function setCategoryFilter(cat) {
      selectedCategoryFilter = cat;
      renderCategoryFilterBar();
      renderAllMenuSections();
    }

    function getDishReviewStats(dishId) {
      const approved = allReviews.filter((r) => r.dishId === dishId && r.status === "approved");
      if (approved.length === 0) return { avg: "New", count: 0 };
      const sum = approved.reduce((acc, r) => acc + Number(r.rating || 5), 0);
      return { avg: (sum / approved.length).toFixed(1), count: approved.length };
    }

    function getSpiceBadgeClass(spice) {
      const s = (spice || "").toLowerCase();
      if (s.includes("spicy") && !s.includes("mild")) return "bg-red-50 text-red-800 border-red-200";
      if (s.includes("medium") || s.includes("rosé")) return "bg-amber-50 text-amber-800 border-amber-200";
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    }

    function renderAllMenuSections() {
      const container = document.getElementById("categorized-menu-container");
      const visibleSections =
        selectedCategoryFilter === "All"
          ? MENU_SECTIONS
          : MENU_SECTIONS.filter((s) => s.key === selectedCategoryFilter);

      container.innerHTML = visibleSections
        .map((sec) => {
          const items = menuItems.filter((m) => m.category === sec.key);
          if (items.length === 0) return "";

          return `
            <div class="space-y-3.5 pt-2 border-t border-cardBorder first:border-t-0 first:pt-0">
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  ${sec.num !== "01" ? `<span class="text-xs font-extrabold text-warmBrown mr-1.5">${sec.num} /</span>` : ""}
                  <h3 class="font-display text-xl sm:text-2xl font-bold text-espresso inline">${sec.title}</h3>
                </div>
                <span class="text-[11px] font-bold text-warmBrown">${items.length} ${items.length === 1 ? "dish" : "dishes"}</span>
              </div>

              <!-- 4-Column Square Rounded Photo Cards matching image_bd7682.jpg -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                ${items
                  .map((item) => {
                    const stats = getDishReviewStats(item.id);
                    const spiceClass = getSpiceBadgeClass(item.spice);
                    return `
                      <div onclick="openReviewModal('${item.id}')" class="group cursor-pointer flex flex-col justify-between space-y-2">
                        <div class="space-y-2">
                          <div class="relative aspect-square rounded-2xl overflow-hidden bg-white border border-cardBorder shadow-2xs">
                            <img
                              src="${item.image}"
                              onerror="this.src='https://placehold.co/500x500/FAF7F2/3A2416?text=${encodeURIComponent(item.name)}'"
                              alt="${item.name}"
                              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div class="absolute top-2 left-2 flex flex-wrap gap-1">
                              <span class="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold border bg-white/95 ${spiceClass}">
                                ${item.spice}
                              </span>
                              ${(item.dietary || [])
                                .map((t) => `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-espresso text-sand">${t}</span>`)
                                .join("")}
                            </div>
                            ${
                              item.soldOut
                                ? `<div class="absolute inset-0 bg-espresso/75 flex items-center justify-center">
                                    <span class="px-2.5 py-1 rounded-full bg-terracotta text-white text-[10px] font-extrabold uppercase">Sold Out</span>
                                  </div>`
                                : ""
                            }
                          </div>

                          <div>
                            <h4 class="font-bold text-xs sm:text-[13px] text-espresso leading-snug group-hover:text-terracotta transition-colors">
                              ${item.name}
                            </h4>
                            <p class="text-xs font-extrabold text-warmBrown mt-0.5">${item.price}</p>
                          </div>
                        </div>

                        <div class="flex items-center justify-between pt-1 border-t border-cardBorder/70">
                          <span class="text-[10px] font-bold text-espresso">
                            <span class="text-amber-500">★</span> ${stats.avg} (${stats.count})
                          </span>
                          <span class="text-[10px] font-extrabold text-terracotta group-hover:underline">Reviews</span>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          `;
        })
        .join("");
    }

    function populateInlineDishSelect() {
      const sel = document.getElementById("inline-review-dish");
      if (!sel) return;
      sel.innerHTML =
        `<option value="general-dining">General Dining Experience at K-Table</option>` +
        menuItems.map((m) => `<option value="${m.id}">${m.name} (${m.price})</option>`).join("");
    }

    function renderApprovedReviewsPreview() {
      const el = document.getElementById("approved-reviews-preview");
      if (!el) return;
      const approved = allReviews.filter((r) => r.status === "approved").slice(-2).reverse();
      if (approved.length === 0) {
        el.innerHTML = `<p class="text-xs text-warmBrown">No approved reviews yet.</p>`;
        return;
      }
      el.innerHTML = approved
        .map(
          (r) => `
          <div class="p-3 rounded-2xl bg-ivory/90 border border-cardBorder text-xs space-y-1">
            <div class="flex items-center justify-between">
              <span class="font-bold text-espresso">${escapeHtml(r.userName)}</span>
              <span class="text-amber-500 font-bold">${"★".repeat(r.rating)}</span>
            </div>
            <p class="text-[11px] text-warmBrown line-clamp-2">"${escapeHtml(r.comment)}"</p>
          </div>
        `
        )
        .join("");
    }

    // ---------------------------------------------------------
    // REVIEW SUBMISSION & EMAIL MODERATION TO kylieyoo55@gmail.com
    // ---------------------------------------------------------
    function openReviewModal(dishId) {
      activeReviewDishId = dishId;
      selectedStarRating = 5;
      document.getElementById("email-dispatch-banner").classList.add("hidden");
      renderReviewModalContent(dishId);
      const modal = document.getElementById("review-modal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }

    function closeReviewModal() {
      activeReviewDishId = null;
      const modal = document.getElementById("review-modal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    function renderReviewModalContent(dishId) {
      const dish = menuItems.find((m) => m.id === dishId);
      if (!dish) return;
      const stats = getDishReviewStats(dishId);
      const approvedReviews = allReviews.filter((r) => r.dishId === dishId && r.status === "approved");

      document.getElementById("review-modal-img").src = dish.image;
      document.getElementById("review-modal-category").textContent = dish.category;
      document.getElementById("review-modal-title").textContent = dish.name;
      document.getElementById("review-modal-price").textContent = dish.price;
      document.getElementById("review-modal-desc").textContent = dish.description;
      document.getElementById("review-modal-rating").textContent = `★ ${stats.avg} (${stats.count})`;

      const spiceClass = getSpiceBadgeClass(dish.spice);
      document.getElementById("review-modal-tags").innerHTML =
        `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${spiceClass}">${dish.spice}</span>` +
        (dish.dietary || [])
          .map((t) => `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-espresso text-sand">${t}</span>`)
          .join("");

      const loginPrompt = document.getElementById("review-login-prompt");
      const submitForm = document.getElementById("review-submit-form");

      if (currentUser) {
        loginPrompt.classList.add("hidden");
        submitForm.classList.remove("hidden");
        document.getElementById("reviewer-display-name").textContent =
          currentUser.displayName || currentUser.email.split("@")[0];
        setReviewStars(selectedStarRating);
      } else {
        loginPrompt.classList.remove("hidden");
        submitForm.classList.add("hidden");
      }

      const listEl = document.getElementById("review-list");
      if (approvedReviews.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-warmBrown bg-white p-4 rounded-2xl border border-cardBorder">No approved reviews yet for this dish. Log in above to be the first!</p>`;
      } else {
        listEl.innerHTML = approvedReviews
          .slice()
          .reverse()
          .map(
            (rev) => `
            <div class="bg-white p-4 rounded-2xl border border-cardBorder space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-bold text-xs text-espresso">${escapeHtml(rev.userName)}</span>
                <span class="text-[10px] text-warmBrown">${rev.createdAt || "Recent"}</span>
              </div>
              <div class="text-amber-500 text-xs">${"★".repeat(rev.rating)}${"☆".repeat(5 - rev.rating)}</div>
              <p class="text-xs text-espresso/90 leading-relaxed">${escapeHtml(rev.comment)}</p>
            </div>
          `
          )
          .join("");
      }
    }

    function setReviewStars(stars) {
      selectedStarRating = stars;
      document.querySelectorAll(".star-btn").forEach((btn) => {
        const val = Number(btn.getAttribute("data-star"));
        btn.className = `star-btn text-2xl transition-colors ${val <= stars ? "text-amber-500" : "text-stone-300"}`;
      });
    }

    function setInlineRating(stars) {
      inlineStarRating = stars;
      document.getElementById("inline-rating-label").textContent = `${stars} / 5 Stars`;
      document.querySelectorAll(".inline-tile").forEach((btn) => {
        const val = Number(btn.getAttribute("data-val"));
        if (val <= stars) {
          btn.className =
            "inline-tile w-10 h-10 rounded-xl border border-espresso bg-espresso text-sand font-bold text-sm flex items-center justify-center transition-all";
        } else {
          btn.className =
            "inline-tile w-10 h-10 rounded-xl border border-cardBorder bg-white text-espresso font-bold text-sm flex items-center justify-center transition-all";
        }
      });
    }

    async function queuePendingReview(dishId, rating, comment) {
      const dish = menuItems.find((m) => m.id === dishId);
      const targetTitle = dish ? dish.name : "General Dining Experience at K-Table";

      const reviewPayload = {
        id: "rev-" + Date.now(),
        dishId,
        dishName: targetTitle,
        userName: currentUser.displayName || currentUser.email.split("@")[0],
        rating: Number(rating),
        comment,
        status: "pending",
        createdAt: new Date().toISOString().split("T")[0]
      };

      let notificationStatus = "not_configured";
      if (SUPABASE_CONFIGURED) {
        if (!currentAuthSession?.access_token) {
          throw new Error("Please sign in again before submitting a review.");
        }
        const savedReview = await apiRequest("/api/reviews", {
          method: "POST",
          body: reviewPayload,
          headers: { Authorization: `Bearer ${currentAuthSession.access_token}` },
        });
        notificationStatus = savedReview.notificationStatus || "failed";
        Object.assign(reviewPayload, savedReview);
      }
      allReviews.push(reviewPayload);
      if (!SUPABASE_CONFIGURED) saveJSON(STORAGE_KEYS.REVIEWS, allReviews);
      updatePendingBadges();
      renderAdminDashboard();
      return notificationStatus;
    }

    async function submitDishReview(e) {
      e.preventDefault();
      if (!currentUser) {
        openAuthModal("login");
        return;
      }
      const comment = document.getElementById("review-comment-input").value.trim();
      if (!comment || !activeReviewDishId) return;

      let notificationStatus;
      try {
        notificationStatus = await queuePendingReview(activeReviewDishId, selectedStarRating, comment);
      } catch (error) {
        showToast(`Could not submit review: ${error.message}`, "error");
        return;
      }
      document.getElementById("review-comment-input").value = "";
      document.getElementById("email-dispatch-banner").classList.remove("hidden");
      showToast(
        notificationStatus === "sent"
          ? "Review saved. The admin Discord channel was notified."
          : notificationStatus === "not_configured"
            ? "Review saved, but the Discord webhook is not configured yet."
            : "Review saved, but the Discord notification failed. Check the server logs.",
        notificationStatus === "sent" ? "success" : "error"
      );
    }

    async function handleInlineReviewSubmit(e) {
      e.preventDefault();
      if (!currentUser) {
        showToast("Please log in with Google or Email to submit a review.", "info");
        openAuthModal("login");
        return;
      }
      const dishId = document.getElementById("inline-review-dish").value;
      const comment = document.getElementById("inline-review-comment").value.trim();
      if (!comment) return;

      let notificationStatus;
      try {
        notificationStatus = await queuePendingReview(dishId, inlineStarRating, comment);
      } catch (error) {
        showToast(`Could not submit review: ${error.message}`, "error");
        return;
      }
      document.getElementById("inline-review-comment").value = "";
      document.getElementById("inline-email-alert").classList.remove("hidden");
      showToast(
        notificationStatus === "sent"
          ? "Review saved. The admin Discord channel was notified."
          : notificationStatus === "not_configured"
            ? "Review saved, but the Discord webhook is not configured yet."
            : "Review saved, but the Discord notification failed. Check the server logs.",
        notificationStatus === "sent" ? "success" : "error"
      );
    }

    function updatePendingBadges() {
      const pendingCount = allReviews.filter((r) => r.status === "pending").length;
      ["header-pending-badge", "mobile-pending-badge"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (pendingCount > 0) {
          el.textContent = pendingCount;
          el.classList.remove("hidden");
        } else {
          el.classList.add("hidden");
        }
      });
      const pill = document.getElementById("tab-pending-pill");
      if (pill) pill.textContent = pendingCount;
    }

    // ---------------------------------------------------------
    // 15-TABLE RESERVATION ENGINE (90-MIN OVERLAP + STRIPE $10 NZD)
    // ---------------------------------------------------------
    const TOTAL_TABLES = 15;
    const SESSION_MINS = 90;

    function generateStartSlots() {
      const slots = [];
      for (let m = 11 * 60; m <= 19 * 60 + 30; m += 30) {
        slots.push(m);
      }
      return slots;
    }

    function formatMins(totalMins) {
      const h24 = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      const ampm = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${mins === 0 ? "00" : mins} ${ampm}`;
    }

    function getAucklandDateAndMinutes() {
      const parts = new Intl.DateTimeFormat("en-NZ", {
        timeZone: "Pacific/Auckland",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
      return {
        date: `${values.year}-${values.month}-${values.day}`,
        minutes: Number(values.hour) * 60 + Number(values.minute),
      };
    }

    function getRemainingTables(dateStr, startMins) {
      const endMins = startMins + SESSION_MINS;
      const overlapping = bookingOccupancy.filter((b) => {
        if (b.date !== dateStr || b.status === "Cancelled") return false;
        const bStart = Number(b.startMins);
        const bEnd = bStart + SESSION_MINS;
        return bStart < endMins && bEnd > startMins;
      });
      return Math.max(0, TOTAL_TABLES - overlapping.length);
    }

    async function refreshBookingAvailability(dateStr) {
      if (!SUPABASE_CONFIGURED || !dateStr) return;
      try {
        bookingOccupancy = await apiRequest(`/api/availability?date=${encodeURIComponent(dateStr)}`);
        renderTimeSlotsIfPresent();
      } catch (error) {
        showToast(`Could not load table availability: ${error.message}`, "error");
      }
    }

    function initBookingDate() {
      const input = document.getElementById("booking-date");
      const today = getAucklandDateAndMinutes().date;
      input.min = today;
      input.value = today;
      input.addEventListener("change", () => refreshBookingAvailability(input.value));
      renderTimeSlots();
      refreshBookingAvailability(today);
    }

    function renderTimeSlots() {
      const dateStr = document.getElementById("booking-date").value;
      const grid = document.getElementById("time-slots-grid");
      const slots = generateStartSlots();
      const aucklandNow = getAucklandDateAndMinutes();
      const dateHasPassed = dateStr < aucklandNow.date;

      if (selectedTimeSlot !== null &&
        (dateHasPassed ||
          (dateStr === aucklandNow.date && selectedTimeSlot <= aucklandNow.minutes) ||
          getRemainingTables(dateStr, selectedTimeSlot) === 0)) {
        selectedTimeSlot = null;
      }

      grid.innerHTML = slots
        .map((mins) => {
          const left = getRemainingTables(dateStr, mins);
          const full = left === 0;
          const passed = dateHasPassed || (dateStr === aucklandNow.date && mins <= aucklandNow.minutes);
          const disabled = full || passed;
          const active = selectedTimeSlot === mins;
          return `
            <button
              type="button"
              ${disabled ? "disabled" : ""}
              onclick="selectTimeSlot(${mins})"
              class="p-2 rounded-xl border text-left transition-all ${
                disabled
                  ? "bg-ivory/50 border-cardBorder text-warmBrown/45 cursor-not-allowed"
                  : active
                  ? "bg-espresso border-espresso text-ivory shadow-2xs"
                  : "bg-ivory hover:bg-white border-cardBorder text-espresso"
              }"
            >
              <div class="font-bold text-xs">${formatMins(mins)}</div>
              <div class="text-[9px] mt-0.5 ${
                passed ? "text-warmBrown/45" : full ? "text-red-700 font-bold" : active ? "text-sand" : "text-warmBrown"
              }">
                ${passed ? "Time passed" : full ? "Full (0/15)" : `${left} of 15 left`}
              </div>
            </button>
          `;
        })
        .join("");

      updateBookingSummary();
    }

    function selectTimeSlot(mins) {
      selectedTimeSlot = mins;
      renderTimeSlots();
    }

    function updateBookingSummary() {
      const dateStr = document.getElementById("booking-date").value;
      const guests = Number(document.getElementById("booking-guests").value);
      const pill = document.getElementById("live-tables-pill");

      document.getElementById("summary-date").textContent = dateStr || "—";
      document.getElementById("summary-guests").textContent = `${guests} ${guests === 1 ? "Guest" : "Guests"} (1 full table of 4)`;

      if (selectedTimeSlot !== null) {
        const sLabel = formatMins(selectedTimeSlot);
        const eLabel = formatMins(selectedTimeSlot + SESSION_MINS);
        const left = getRemainingTables(dateStr, selectedTimeSlot);
        document.getElementById("summary-time").textContent = `${sLabel} – ${eLabel}`;
        pill.textContent = `${left} of 15 tables left`;
      } else {
        document.getElementById("summary-time").textContent = "Select arrival time";
        pill.textContent = "15 of 15 tables left";
      }
    }

    function openStripeCheckoutModal() {
      const dateStr = document.getElementById("booking-date").value;
      const guests = Number(document.getElementById("booking-guests").value);
      const guestName = document.getElementById("guest-name").value.trim();
      const guestEmail = document.getElementById("guest-email").value.trim();

      if (!dateStr) {
        showToast("Please select a reservation date.", "error");
        return;
      }
      if (selectedTimeSlot === null) {
        showToast("Please choose an available arrival time slot.", "error");
        return;
      }
      if (!guestName || !guestEmail) {
        showToast("Please enter your full name and email address.", "error");
        return;
      }
      if (getRemainingTables(dateStr, selectedTimeSlot) <= 0) {
        showToast("All 15 tables are occupied for that 90-minute window.", "error");
        renderTimeSlots();
        return;
      }

      const sLabel = formatMins(selectedTimeSlot);
      const eLabel = formatMins(selectedTimeSlot + SESSION_MINS);

      pendingBookingPayload = {
        date: dateStr,
        startMins: selectedTimeSlot,
        timeWindow: `${sLabel} – ${eLabel}`,
        guests,
        guestName,
        guestEmail
      };

      document.getElementById("stripe-modal-summary").innerHTML = `
        <div class="flex justify-between"><span class="text-warmBrown">Guest:</span><span class="font-bold text-espresso">${escapeHtml(guestName)}</span></div>
        <div class="flex justify-between"><span class="text-warmBrown">Date & Session:</span><span class="font-bold text-espresso">${dateStr} (${sLabel} – ${eLabel})</span></div>
        <div class="flex justify-between"><span class="text-warmBrown">Table Hold:</span><span class="font-bold text-espresso">${guests} Guests (1 Table of 4)</span></div>
        <div class="flex justify-between pt-1.5 border-t border-cardBorder"><span class="font-bold text-espresso">Reservation Hold Deposit:</span><span class="font-extrabold text-terracotta">$10.00 NZD</span></div>
      `;

      const modal = document.getElementById("stripe-modal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }

    function closeStripeCheckoutModal() {
      const modal = document.getElementById("stripe-modal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    async function startStripeCheckout() {
      if (!pendingBookingPayload) return;
      const btn = document.getElementById("stripe-submit-btn");
      btn.disabled = true;
      try {
        btn.textContent = "Opening Stripe Checkout...";
        const checkout = await apiRequest("/api/stripe/checkout-session", {
          method: "POST",
          body: pendingBookingPayload,
        });
        if (typeof checkout.url !== "string") {
          throw new Error("Stripe did not return a checkout link.");
        }
        window.location.assign(checkout.url);
      } catch (error) {
        showToast(`Could not start Stripe Checkout: ${error.message}`, "error");
        btn.disabled = false;
        btn.textContent = "Continue to Stripe Checkout";
      }
    }

    async function completeStripeCheckoutReturn() {
      const returnUrl = new URL(window.location.href);
      if (returnUrl.searchParams.get("payment") === "cancelled") {
        showToast("Payment was cancelled. No reservation was confirmed.", "info");
        window.history.replaceState(null, "", `${returnUrl.pathname}#booking`);
        return;
      }

      const sessionId = returnUrl.searchParams.get("stripe_session_id");
      if (!sessionId) return;

      try {
        const record = await apiRequest("/api/stripe/confirm", {
          method: "POST",
          body: { sessionId },
        });
        if (!allBookings.some((booking) => booking.id === record.id)) {
          allBookings.push(record);
        }
        document.getElementById("booking-date").value = record.date;
        selectedTimeSlot = null;
        await refreshBookingAvailability(record.date);
        renderTimeSlots();
        document.getElementById("receipt-details").innerHTML = `
          Ref <strong>${escapeHtml(record.refCode)}</strong> • Reservation confirmed for <strong>${escapeHtml(record.guestName)}</strong> (${record.guests} guests) on <strong>${escapeHtml(record.date)}</strong> (${escapeHtml(record.timeWindow)}). The NZ$10.00 deposit has been paid.
        `;
        document.getElementById("booking-receipt").classList.remove("hidden");
        renderAdminDashboard();
        showToast(`Payment received and reservation confirmed. Reference: ${record.refCode}`, "success");
        window.history.replaceState(null, "", `${returnUrl.pathname}#booking`);
      } catch (error) {
        showToast(`We could not confirm the reservation after returning from Stripe: ${error.message}. If Stripe shows a successful payment, contact K-Table before paying again.`, "error");
      }
    }

    // ---------------------------------------------------------
    // CUSTOMER LOGIN (GOOGLE & EMAIL)
    // ---------------------------------------------------------
    function openAuthModal(mode = "login") {
      authModalMode = mode;
      updateAuthModalLabels();
      const modal = document.getElementById("auth-modal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }

    function closeAuthModal() {
      const modal = document.getElementById("auth-modal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    function toggleAuthMode() {
      authModalMode = authModalMode === "login" ? "signup" : "login";
      updateAuthModalLabels();
    }

    function updateAuthModalLabels() {
      const isSignup = authModalMode === "signup";
      document.getElementById("auth-modal-title").textContent = isSignup ? "Create Account" : "Welcome Back";
      document.getElementById("auth-name-field").classList.toggle("hidden", !isSignup);
      document.getElementById("auth-submit-btn").textContent = isSignup ? "Sign Up with Email" : "Log In with Email";
      document.getElementById("auth-switch-text").textContent = isSignup
        ? "Already have an account?"
        : "Don't have an account?";
      document.getElementById("auth-switch-btn").textContent = isSignup ? "Log In" : "Create Account";
    }

    async function handleGoogleSignIn() {
      if (!SUPABASE_AUTH_CLIENT) {
        showToast("Customer authentication is not configured. Please contact the site administrator.", "error");
        return;
      }

      try {
        const { error } = await SUPABASE_AUTH_CLIENT.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: window.location.href.split("#")[0] },
        });
        if (error) showToast(`Google sign-in failed: ${error.message}`, "error");
      } catch (error) {
        showToast(`Google sign-in failed: ${error.message}`, "error");
      }
    }

    async function handleEmailAuthSubmit(e) {
      e.preventDefault();
      if (!SUPABASE_AUTH_CLIENT) {
        showToast("Customer authentication is not configured. Please contact the site administrator.", "error");
        return;
      }

      const email = document.getElementById("auth-email-input").value.trim();
      const password = document.getElementById("auth-password-input").value;
      const rawName = document.getElementById("auth-name-input").value.trim();
      const isSignup = authModalMode === "signup";
      try {
        const result = isSignup
          ? await SUPABASE_AUTH_CLIENT.auth.signUp({
              email,
              password,
              options: {
                data: rawName ? { full_name: rawName } : {},
                emailRedirectTo: window.location.href.split("#")[0],
              },
            })
          : await SUPABASE_AUTH_CLIENT.auth.signInWithPassword({ email, password });

        if (result.error) {
          showToast(`Email sign-in failed: ${result.error.message}`, "error");
          return;
        }
        if (isSignup && !result.data.session) {
          closeAuthModal();
          showToast("Check your email to confirm your account, then sign in.", "info");
          return;
        }

        setCustomerSession(result.data.session);
        closeAuthModal();
        if (activeReviewDishId) renderReviewModalContent(activeReviewDishId);
        showToast(isSignup ? "Account created and signed in." : "Signed in successfully.", "success");
      } catch (error) {
        showToast(`Email sign-in failed: ${error.message}`, "error");
      }
    }

    async function handleCustomerSignOut() {
      if (SUPABASE_AUTH_CLIENT) {
        try {
          const { error } = await SUPABASE_AUTH_CLIENT.auth.signOut();
          if (error) {
            showToast(`Could not sign out: ${error.message}`, "error");
            return;
          }
        } catch (error) {
          showToast(`Could not sign out: ${error.message}`, "error");
          return;
        }
      }
      setCustomerSession(null);
      if (activeReviewDishId) renderReviewModalContent(activeReviewDishId);
      showToast("Logged out.", "info");
    }

    function setCustomerSession(session) {
      currentAuthSession = session;
      const user = session?.user;
      currentUser = user
        ? {
            displayName: user.user_metadata?.full_name || user.user_metadata?.name || user.email.split("@")[0],
            email: user.email,
            provider: user.app_metadata?.provider || "email",
          }
        : null;
      if (currentUser) saveJSON(STORAGE_KEYS.USER, currentUser);
      else localStorage.removeItem(STORAGE_KEYS.USER);
      updateAuthUI();
    }

    async function initializeCustomerAuth() {
      if (!SUPABASE_AUTH_CLIENT) {
        localStorage.removeItem(STORAGE_KEYS.USER);
        updateAuthUI();
        return;
      }

      SUPABASE_AUTH_CLIENT.auth.onAuthStateChange((_event, session) => {
        setCustomerSession(session);
      });
      try {
        const { data, error } = await SUPABASE_AUTH_CLIENT.auth.getSession();
        if (error) {
          showToast(`Could not restore sign-in: ${error.message}`, "error");
          return;
        }
        setCustomerSession(data.session);
      } catch (error) {
        showToast(`Could not restore sign-in: ${error.message}`, "error");
      }
    }

    function updateAuthUI() {
      const headerArea = document.getElementById("auth-header-area");
      const mobileArea = document.getElementById("mobile-auth-area");
      const feedbackBox = document.getElementById("feedback-auth-box");

      if (currentUser) {
        const name = currentUser.displayName || currentUser.email.split("@")[0];
        headerArea.innerHTML = `
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-espresso bg-sand px-3 py-1.5 rounded-full">Hi, ${escapeHtml(name)}</span>
            <button onclick="handleCustomerSignOut()" class="text-xs font-bold text-warmBrown hover:text-terracotta">Sign Out</button>
          </div>
        `;
        mobileArea.innerHTML = `
          <div class="flex items-center justify-between w-full">
            <span class="text-sm font-bold text-espresso">Hi, ${escapeHtml(name)}</span>
            <button onclick="handleCustomerSignOut(); closeMobileMenu()" class="px-3.5 py-1.5 rounded-full bg-sand text-xs font-bold">Sign Out</button>
          </div>
        `;
        if (feedbackBox) {
          feedbackBox.innerHTML = `
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-emerald-900">✓ Signed in as ${escapeHtml(name)} (${escapeHtml(currentUser.email)})</span>
              <button type="button" onclick="handleCustomerSignOut()" class="font-bold text-terracotta underline">Sign Out</button>
            </div>
          `;
        }

        const nameInput = document.getElementById("guest-name");
        const emailInput = document.getElementById("guest-email");
        if (nameInput && !nameInput.value && currentUser.displayName) nameInput.value = currentUser.displayName;
        if (emailInput && !emailInput.value && currentUser.email) emailInput.value = currentUser.email;
      } else {
        headerArea.innerHTML = `
          <button onclick="openAuthModal('login')" class="px-4 py-2 text-sm font-bold rounded-full bg-espresso hover:bg-espressoHover text-ivory transition-colors">
            Login
          </button>
        `;
        mobileArea.innerHTML = `
          <button onclick="closeMobileMenu(); openAuthModal('login')" class="w-full py-3 rounded-full bg-espresso text-ivory font-bold text-sm">
            Customer Login (Google / Email)
          </button>
        `;
        if (feedbackBox) {
          feedbackBox.innerHTML = `
            <button type="button" onclick="openAuthModal('login')" class="w-full py-2.5 px-4 rounded-full bg-white hover:bg-sand/50 border border-cardBorder text-xs font-bold text-espresso flex items-center justify-center gap-2 transition-colors">
              <span class="text-blue-600 font-extrabold">G</span>
              <span>Login with Google or Email</span>
            </button>
            <p class="text-[11px] text-warmBrown">Please log in with Email or Google to submit your review.</p>
          `;
        }
      }
    }

    // ---------------------------------------------------------
    // ADMIN PORTAL (kylieyoo55@gmail.com / Yooy2242)
    // ---------------------------------------------------------
    function openAdminModal() {
      const modal = document.getElementById("admin-modal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      syncAdminModalState();
    }

    function closeAdminModal() {
      const modal = document.getElementById("admin-modal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    function syncAdminModalState() {
      const loginView = document.getElementById("admin-login-view");
      const dashView = document.getElementById("admin-dashboard-view");
      const logoutBtn = document.getElementById("admin-logout-btn");

      if (isAdminLoggedIn) {
        loginView.classList.add("hidden");
        dashView.classList.remove("hidden");
        logoutBtn.classList.remove("hidden");
        renderAdminDashboard();
      } else {
        loginView.classList.remove("hidden");
        dashView.classList.add("hidden");
        logoutBtn.classList.add("hidden");
      }
    }

    async function handleAdminLogin(e) {
      e.preventDefault();
      const email = document.getElementById("admin-email-input").value.trim();
      const password = document.getElementById("admin-password-input").value;

      try {
        const response = await fetch("/api/admin-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || "Invalid admin credentials.");
        if (SUPABASE_CONFIGURED) await loadAdminDataFromDatabase();
        isAdminLoggedIn = true;
        syncAdminModalState();
        showToast("Welcome back, Kylie! Admin portal unlocked.", "success");
      } catch (error) {
        showToast(error.message || "Invalid admin email or password.", "error");
      }
    }

    async function handleAdminLogout() {
      try {
        await apiRequest("/api/admin-logout", { method: "POST" });
      } catch (error) {
        showToast(`Could not end the admin session: ${error.message}`, "error");
      }
      isAdminLoggedIn = false;
      syncAdminModalState();
      showToast("Admin logged out.", "info");
    }

    function switchAdminTab(tab) {
      ["reviews", "menu", "reservations"].forEach((t) => {
        const panel = document.getElementById(`admin-panel-${t}`);
        const btn = document.getElementById(`admin-tab-${t}`);
        if (t === tab) {
          panel.classList.remove("hidden");
          btn.classList.add("bg-espresso", "text-ivory");
          btn.classList.remove("bg-white", "text-espresso", "border", "border-cardBorder");
        } else {
          panel.classList.add("hidden");
          btn.classList.remove("bg-espresso", "text-ivory");
          btn.classList.add("bg-white", "text-espresso", "border", "border-cardBorder");
        }
      });
    }

    function renderAdminDashboard() {
      const pending = allReviews.filter((r) => r.status === "pending");
      const approved = allReviews.filter((r) => r.status === "approved");
      const confirmedBookings = allBookings.filter((b) => b.status !== "Cancelled");
      const capturedDeposits = confirmedBookings.filter((b) => String(b.paymentStatus || "").startsWith("Paid")).length;

      document.getElementById("stat-pending-reviews").textContent = pending.length;
      document.getElementById("stat-approved-reviews").textContent = approved.length;
      document.getElementById("stat-total-bookings").textContent = confirmedBookings.length;
      document.getElementById("stat-total-deposits").textContent = `$${capturedDeposits * 10} NZD`;
      updatePendingBadges();

      // Tab 1: Review Moderation Queue
      const revListEl = document.getElementById("admin-reviews-list");
      const sortedReviews = allReviews.slice().sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return 0;
      });

      revListEl.innerHTML = sortedReviews
        .map((r) => {
          const isPending = r.status === "pending";
          const isApproved = r.status === "approved";
          return `
            <div class="bg-white p-4 rounded-2xl border ${
              isPending ? "border-terracotta ring-1 ring-terracotta/25" : "border-cardBorder"
            } flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    isPending
                      ? "bg-amber-100 text-amber-900"
                      : isApproved
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-red-100 text-red-800"
                  }">
                    ${isPending ? "Pending Approval" : isApproved ? "Published" : "Unpublished"}
                  </span>
                  <span class="font-bold text-sm text-espresso">${escapeHtml(r.dishName || r.dishId)}</span>
                  <span class="text-xs text-amber-500 font-bold">${"★".repeat(r.rating)}</span>
                </div>
                <p class="text-xs text-warmBrown">By <strong>${escapeHtml(r.userName)}</strong> (${escapeHtml(r.userEmail || "Member")}) • ${r.createdAt || "Recent"}</p>
                <p class="text-sm text-espresso pt-0.5">"${escapeHtml(r.comment)}"</p>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                ${
                  !isApproved
                    ? `<button onclick="moderateReviewStatus('${r.id}', 'approved')" class="px-3.5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">Approve & Publish</button>`
                    : `<button onclick="moderateReviewStatus('${r.id}', 'rejected')" class="px-3 py-2 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold">Unpublish</button>`
                }
                <button onclick="deleteReviewAdmin('${r.id}')" class="px-3 py-2 rounded-full bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `;
        })
        .join("");

      // Tab 2: Menu Editor
      const menuGrid = document.getElementById("admin-menu-grid");
      menuGrid.innerHTML = menuItems
        .map(
          (item) => `
          <div class="bg-white p-4 rounded-2xl border border-cardBorder flex items-center gap-4">
            <img src="${item.image}" alt="${item.name}" class="w-20 h-20 rounded-xl object-cover shrink-0 bg-canvas border border-cardBorder" />
            <div class="flex-1 min-w-0 space-y-1">
              <span class="text-[10px] font-bold uppercase text-warmBrown">${item.category}</span>
              <h5 class="font-bold text-sm text-espresso truncate">${item.name}</h5>
              <p class="text-xs font-bold text-terracotta">${item.price} • ${item.spice}</p>
              <div class="flex flex-wrap gap-1.5 pt-1">
                <button onclick="openDishEditorModal('${item.id}')" class="px-3 py-1 rounded-full bg-sand hover:bg-sandDeep text-espresso text-xs font-bold">Edit Photo / Info</button>
                <button onclick="toggleMenuSoldOut('${item.id}')" class="px-2.5 py-1 rounded-full text-xs font-bold ${
                  item.soldOut ? "bg-red-100 text-red-800" : "bg-canvas text-warmBrown"
                }">${item.soldOut ? "Sold Out" : "Available"}</button>
                <button onclick="deleteDishAdmin('${item.id}')" class="px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-xs font-bold">Delete</button>
              </div>
            </div>
          </div>
        `
        )
        .join("");

      // Tab 3: Table Reservations
      const tbody = document.getElementById("admin-reservations-tbody");
      if (allBookings.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-warmBrown">No table reservations yet.</td></tr>`;
      } else {
        tbody.innerHTML = allBookings
          .slice()
          .reverse()
          .map(
            (b) => `
            <tr class="hover:bg-canvas/60">
              <td class="py-3 px-4 font-mono text-xs font-bold">${escapeHtml(b.refCode || b.id)}</td>
              <td class="py-3 px-4">
                <div class="font-bold text-xs">${escapeHtml(b.date)}</div>
                <div class="text-[11px] text-warmBrown">${escapeHtml(b.timeWindow)}</div>
              </td>
              <td class="py-3 px-4">
                <div class="font-bold text-xs">${escapeHtml(b.guestName)}</div>
                <div class="text-[11px] text-warmBrown">${escapeHtml(b.guestEmail)}</div>
              </td>
              <td class="py-3 px-4 text-xs">${b.guests} Guests (1 Table)</td>
              <td class="py-3 px-4 text-xs font-bold text-emerald-700">${escapeHtml(b.paymentStatus)}</td>
              <td class="py-3 px-4">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  b.status === "Cancelled"
                    ? "bg-red-100 text-red-700"
                    : b.status === "Pending Payment"
                    ? "bg-amber-100 text-amber-900"
                    : "bg-emerald-100 text-emerald-800"
                }">${b.status}</span>
              </td>
              <td class="py-3 px-4 text-right">
                ${
                  b.status !== "Cancelled"
                    ? `<button onclick="cancelReservationAdmin('${b.id}')" class="px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold">Cancel</button>`
                    : "—"
                }
              </td>
            </tr>
          `
          )
          .join("");
      }
    }

    async function moderateReviewStatus(reviewId, nextStatus) {
      const target = allReviews.find((r) => r.id === reviewId);
      if (!target) return;
      if (SUPABASE_CONFIGURED) {
        try {
          await apiRequest(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
            method: "PATCH",
            body: { status: nextStatus },
          });
        } catch (error) {
          showToast(`Could not update review: ${error.message}`, "error");
          return;
        }
      }
      target.status = nextStatus;
      if (!SUPABASE_CONFIGURED) saveJSON(STORAGE_KEYS.REVIEWS, allReviews);
      updatePendingBadges();
      refreshMenuAndReviewViews();
      renderAdminDashboard();
      showToast(nextStatus === "approved" ? "Review approved and published!" : "Review unpublished.", "success");
    }

    async function deleteReviewAdmin(reviewId) {
      if (SUPABASE_CONFIGURED) {
        try {
          await apiRequest(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, { method: "DELETE" });
        } catch (error) {
          showToast(`Could not delete review: ${error.message}`, "error");
          return;
        }
      }
      allReviews = allReviews.filter((r) => r.id !== reviewId);
      if (!SUPABASE_CONFIGURED) saveJSON(STORAGE_KEYS.REVIEWS, allReviews);
      updatePendingBadges();
      refreshMenuAndReviewViews();
      renderAdminDashboard();
      showToast("Review deleted.", "info");
    }

    async function cancelReservationAdmin(bookingId) {
      const target = allBookings.find((b) => b.id === bookingId);
      if (!target) return;
      if (SUPABASE_CONFIGURED) {
        try {
          await apiRequest(`/api/admin/reservations/${encodeURIComponent(bookingId)}`, { method: "PATCH" });
        } catch (error) {
          showToast(`Could not cancel reservation: ${error.message}`, "error");
          return;
        }
      }
      target.status = "Cancelled";
      if (!SUPABASE_CONFIGURED) saveJSON(STORAGE_KEYS.BOOKINGS, allBookings);
      renderTimeSlotsIfPresent();
      renderAdminDashboard();
      showToast("Reservation cancelled and table released.", "info");
    }

    function openDishEditorModal(dishId = null) {
      const modal = document.getElementById("dish-editor-modal");
      const heading = document.getElementById("dish-editor-heading");
      document.getElementById("edit-dish-file").value = "";

      if (dishId) {
        const item = menuItems.find((m) => m.id === dishId);
        if (!item) return;
        heading.textContent = "Edit Menu Item";
        document.getElementById("edit-dish-id").value = item.id;
        document.getElementById("edit-dish-name").value = item.name;
        document.getElementById("edit-dish-category").value = item.category;
        document.getElementById("edit-dish-price").value = item.price;
        document.getElementById("edit-dish-spice").value = item.spice;
        document.getElementById("edit-dish-dietary").value = (item.dietary || []).join(", ");
        document.getElementById("edit-dish-description").value = item.description;
        document.getElementById("edit-dish-image").value = item.image;
        document.getElementById("edit-dish-preview").src = item.image;
      } else {
        heading.textContent = "Add New Menu Item";
        document.getElementById("edit-dish-id").value = "dish-" + Date.now();
        document.getElementById("edit-dish-name").value = "";
        document.getElementById("edit-dish-category").value = "Mains & Rice Bowls";
        document.getElementById("edit-dish-price").value = "$24 NZD";
        document.getElementById("edit-dish-spice").value = "Mild";
        document.getElementById("edit-dish-dietary").value = "";
        document.getElementById("edit-dish-description").value = "";
        const defaultImg = "https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80";
        document.getElementById("edit-dish-image").value = defaultImg;
        document.getElementById("edit-dish-preview").src = defaultImg;
      }

      modal.classList.remove("hidden");
      modal.classList.add("flex");
    }

    function closeDishEditorModal() {
      const modal = document.getElementById("dish-editor-modal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    function handleDishPhotoUpload(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement("canvas");
          const MAX_W = 800;
          const scale = Math.min(1, MAX_W / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          document.getElementById("edit-dish-image").value = dataUrl;
          document.getElementById("edit-dish-preview").src = dataUrl;
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    async function persistMenuItems(nextMenuItems) {
      if (SUPABASE_CONFIGURED) {
        return apiRequest("/api/admin/menu", {
          method: "PUT",
          body: nextMenuItems,
        });
      }
      saveJSON(STORAGE_KEYS.MENU, nextMenuItems);
      return nextMenuItems;
    }

    async function saveDishEditorForm(e) {
      e.preventDefault();
      const id = document.getElementById("edit-dish-id").value;
      const dietaryArr = document
        .getElementById("edit-dish-dietary")
        .value.split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      const existing = menuItems.find((m) => m.id === id);
      const updated = {
        id,
        name: document.getElementById("edit-dish-name").value.trim(),
        category: document.getElementById("edit-dish-category").value,
        price: document.getElementById("edit-dish-price").value.trim(),
        spice: document.getElementById("edit-dish-spice").value.trim(),
        dietary: dietaryArr,
        description: document.getElementById("edit-dish-description").value.trim(),
        image: document.getElementById("edit-dish-image").value.trim(),
        soldOut: existing ? Boolean(existing.soldOut) : false
      };

      const nextMenuItems = existing ? menuItems.map((m) => (m.id === id ? updated : m)) : [...menuItems, updated];
      try {
        menuItems = await persistMenuItems(nextMenuItems);
        refreshMenuAndReviewViews();
        renderAdminDashboard();
        closeDishEditorModal();
        showToast("Menu item saved!", "success");
      } catch (error) {
        showToast(`Could not save menu item: ${error.message}`, "error");
      }
    }

    async function toggleMenuSoldOut(dishId) {
      const nextMenuItems = menuItems.map((m) => (m.id === dishId ? { ...m, soldOut: !m.soldOut } : m));
      try {
        menuItems = await persistMenuItems(nextMenuItems);
        refreshMenuAndReviewViews();
        renderAdminDashboard();
        showToast("Availability updated.", "info");
      } catch (error) {
        showToast(`Could not update availability: ${error.message}`, "error");
      }
    }

    async function deleteDishAdmin(dishId) {
      const nextMenuItems = menuItems.filter((m) => m.id !== dishId);
      try {
        menuItems = await persistMenuItems(nextMenuItems);
        refreshMenuAndReviewViews();
        renderAdminDashboard();
        showToast("Menu item deleted.", "info");
      } catch (error) {
        showToast(`Could not delete menu item: ${error.message}`, "error");
      }
    }

    async function resetMenuToDefault() {
      try {
        menuItems = await persistMenuItems([...DEFAULT_MENU_ITEMS]);
        refreshMenuAndReviewViews();
        renderAdminDashboard();
        showToast("Restored default Korean menu & photos.", "success");
      } catch (error) {
        showToast(`Could not restore the default menu: ${error.message}`, "error");
      }
    }

    // ---------------------------------------------------------
    // HELPERS & INITIALIZATION
    // ---------------------------------------------------------
    function showToast(message, type = "info") {
      const container = document.getElementById("toast-container");
      const toast = document.createElement("div");
      const cls =
        type === "success"
          ? "bg-emerald-900 border-emerald-500 text-white"
          : type === "error"
          ? "bg-red-900 border-red-500 text-white"
          : "bg-espresso border-sand text-ivory";
      toast.className = `pointer-events-auto px-4 py-3.5 rounded-2xl border shadow-xl text-xs sm:text-sm font-medium animate-fadeUp ${cls}`;
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transition = "opacity 0.3s ease";
        setTimeout(() => toast.remove(), 300);
      }, 3600);
    }

    function toggleMobileMenu() {
      document.getElementById("mobile-menu").classList.toggle("hidden");
      document.getElementById("hamburger-icon").classList.toggle("hidden");
      document.getElementById("close-icon").classList.toggle("hidden");
    }

    function closeMobileMenu() {
      document.getElementById("mobile-menu").classList.add("hidden");
      document.getElementById("hamburger-icon").classList.remove("hidden");
      document.getElementById("close-icon").classList.add("hidden");
    }

    function escapeHtml(str) {
      if (!str) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    window.addEventListener("DOMContentLoaded", async () => {
      await initializeCustomerAuth();
      await loadSiteDataFromDatabase();
      if (document.getElementById("category-filter-bar")) renderCategoryFilterBar();
      if (document.getElementById("categorized-menu-container")) renderAllMenuSections();
      if (document.getElementById("inline-review-dish")) populateInlineDishSelect();
      if (document.getElementById("approved-reviews-preview")) renderApprovedReviewsPreview();
      if (document.getElementById("booking-date")) initBookingDate();
      updateAuthUI();
      updatePendingBadges();
      await completeStripeCheckoutReturn();
    });
