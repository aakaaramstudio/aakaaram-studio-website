-- Aakaaram Studio Initial Seed Data
-- All sample products are clearly flagged with is_sample = 1 so they can be easily replaced or deleted in Admin.

SET NAMES utf8mb4;

-- Categories (10 core categories)
INSERT INTO categories (id, name, slug, description, image_url, sort_order, is_active) VALUES
(1, 'Home Décor', 'home-decor', 'Sculptural vases, architectural showpieces, and modern tabletop accents crafted in matte PLA+.', '/assets/images/prod-showpiece.jpg', 1, 1),
(2, 'Miniatures & Statues', 'miniatures-statues', 'Precision architectural scale models, intricate temples, and custom sculpted figurines.', '/assets/images/prod-temple.jpg', 2, 1),
(3, 'Personalized Gifts', 'personalized-gifts', 'Illuminated lithophanes, custom family keepsakes, and thoughtful made-to-order gifts.', '/assets/images/prod-gift.jpg', 3, 1),
(4, 'Religious & Spiritual Articles', 'religious-spiritual', 'Refined modern idols, mandir accents, and spiritual décor printed with serene detail.', '/assets/images/prod-idol.jpg', 4, 1),
(5, 'Keychains & Accessories', 'keychains-accessories', 'Custom dual-tone name keychains, bag tags, and everyday carry accessories.', '/assets/images/prod-keychain.jpg', 5, 1),
(6, 'Lamps & Lighting', 'lamps-lighting', 'Ambient shadow lamps, Voronoi shades, and warm architectural mood lighting.', '/assets/images/prod-shadowlamp.jpg', 6, 1),
(7, 'Desk Accessories', 'desk-accessories', 'Modular organizers, pen caddies, phone stands, and clutter-free studio essentials.', '/assets/images/prod-desk.jpg', 7, 1),
(8, 'Functional 3D Prints', 'functional-3d-prints', 'Articulated flexi creations, mechanical prints, and practical everyday hardware.', '/assets/images/prod-flexi.jpg', 8, 1),
(9, 'Wall Art', 'wall-art', 'Parametric wall reliefs and backlit LED architectural panels for contemporary spaces.', '/assets/images/prod-wallart.jpg', 9, 1),
(10, 'Custom 3D Products', 'custom-3d-products', 'Bespoke prototypes, custom nameplates, and one-off creations built from your ideas.', '/assets/images/custom-banner.jpg', 10, 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Sample Products (10 realistic sample products across all requested categories, flagged is_sample = 1)
INSERT INTO products (
  id, category_id, sku, name, slug, short_description, description, specifications_json,
  price_inr, discount_price_inr, dimensions, weight_grams, available_colors_json,
  material, manufacturing_days, stock_qty, stock_status, shipping_info,
  is_customizable, is_featured, is_bestseller, is_published, is_sample, sales_count
) VALUES
(
  1, 5, 'AAK-KEY-001', 'Sample: Personalized Dual-Tone Name Keychain', 'personalized-dual-tone-name-keychain',
  'Crisp two-color 3D-printed name keychain with brushed brass split ring and matte architectural finish.',
  'Crafted layer by layer in high-strength matte PLA+, each Personalized Dual-Tone Name Keychain pairs bold raised lettering with a contrasting backing silhouette. Ideal for everyday keys, backpacks, corporate welcome kits, and thoughtful return gifts.',
  '{"Layer Resolution":"0.12 mm fine detail","Hardware":"Brushed brass split ring","Finish":"Matte satin texture","Origin":"3D printed in Ahmedabad, India"}',
  249.00, 199.00, '7.5 × 2.6 × 0.7 cm', 18,
  '["Burnt Orange & Charcoal","Ivory & Bronze","Deep Charcoal & Sand","Sage & Cream"]',
  'Matte PLA+', '2-3 business days', 50, 'made_to_order', 'Dispatched in 2-3 business days via tracked courier',
  1, 1, 1, 1, 1, 0
),
(
  2, 8, 'AAK-FLX-002', 'Sample: Articulated Flexi Crystal Dragon', 'articulated-flexi-crystal-dragon',
  'Print-in-place articulated miniature dragon with fluid segmented joints in dual-tone silk bronze & terracotta.',
  'Engineered with zero assembly and smooth interlocking joints, our Articulated Flexi Crystal Dragon glides effortlessly across desks and shelves. Printed in silk-finish dual-extrusion PLA for subtle metallic highlights along every faceted scale.',
  '{"Articulation":"28 flexible interlocking segments","Resolution":"0.16 mm precision","Finish":"Silk dual-tone sheen","Care":"Wipe gently with dry microfiber cloth"}',
  799.00, 649.00, '22 × 6 × 4.5 cm', 95,
  '["Silk Bronze & Terracotta","Obsidian & Copper","Warm Ivory & Gold"]',
  'Silk Dual-Tone PLA', '2-4 business days', 25, 'in_stock', 'Ready to ship in 48 hours',
  1, 0, 1, 1, 1, 0
),
(
  3, 2, 'AAK-TMP-003', 'Sample: Miniature Architectural Heritage Temple', 'miniature-architectural-heritage-temple',
  'Intricate scale miniature temple showcasing carved shikhara tiers, pillars, and sandstone-ivory detailing.',
  'A tribute to timeless Indian temple architecture, precision-printed in warm sandstone-filled PLA. Every pillar, stepped plinth, and shikhara spire is rendered at ultra-fine layer resolution for home mandirs, display cabinets, and heritage gifting.',
  '{"Layer Height":"0.10 mm ultra-fine","Detail":"Multi-part precision shikhara & mandapa","Weight":"Approx. 340 g","Packaging":"Foam-cushioned keepsake box"}',
  2499.00, 2199.00, '16 × 16 × 22 cm', 340,
  '["Sandstone Ivory","Antique Bronze","Charcoal Stone"]',
  'Marble-Fill & Matte PLA+', '4-6 business days', 8, 'made_to_order', 'Insured protective packaging across India',
  1, 1, 1, 1, 1, 0
),
(
  4, 4, 'AAK-REL-004', 'Sample: Faceted Matte Bronze Ganesha Idol', 'faceted-matte-bronze-ganesha-idol',
  'Contemporary polygonal Lord Ganesha idol finished in serene matte antique bronze.',
  'Blending sacred Indian iconography with modern faceted geometry, this minimalist Ganesha sculpture brings calm sophistication to pooja rooms, work desks, and housewarming gifts.',
  '{"Style":"Low-poly contemporary sculpture","Material":"Bronze-infused PLA","Finish":"Matte hand-finished","Indoor Use":"Recommended indoors away from direct heat"}',
  1499.00, 1299.00, '11 × 9 × 15 cm', 210,
  '["Antique Bronze","Warm Sandstone","Deep Charcoal"]',
  'Bronze PLA', '3-4 business days', 14, 'in_stock', 'Dispatched in 2-3 business days',
  0, 1, 1, 1, 1, 0
),
(
  5, 3, 'AAK-FAM-005', 'Sample: Bespoke Custom Family Figurine Sculpture', 'bespoke-custom-family-figurine-sculpture',
  'Custom minimalist family sculpture crafted from your reference photograph on an engraved plinth.',
  'Upload your favorite family photo and our digital artists will sculpt a clean, warm-toned minimalist figurine composition tailored to your family members, posture, and custom engraved baseplate.',
  '{"Sculpting":"Custom digital modeling from photo","Proofing":"Digital preview before printing","Base":"Weighted matte plinth with nameplate","Lead Time":"6-8 business days"}',
  3499.00, NULL, '18 × 12 × 20 cm', 420,
  '["Ivory & Terracotta","Warm Bronze & Cream","Monochrome Charcoal"]',
  'Resin-Finish / High-Detail PLA+', '6-8 business days', 10, 'made_to_order', 'Includes digital preview approval before print',
  1, 1, 0, 1, 1, 0
),
(
  6, 6, 'AAK-LMP-006', 'Sample: Mandala Lattice Ambient Shadow Lamp', 'mandala-lattice-ambient-shadow-lamp',
  'Geometric lattice shade casting warm mandala light patterns across bedroom and living room walls.',
  'Designed to transform quiet evenings, the Mandala Lattice Shadow Lamp projects crisp geometric shadows up to 2 meters across surrounding surfaces. Supplied with a warm energy-efficient LED bulb and braided cord with Indian plug.',
  '{"Light Source":"Warm E14/E27 LED included","Cord":"1.5m switchable Indian 2-pin plug","Heat Safe":"PETG inner core for cool operation","Voltage":"220-240V AC India compatible"}',
  1899.00, 1599.00, '16 × 16 × 24 cm', 380,
  '["Warm Ivory","Burnt Terracotta","Matte Charcoal"]',
  'PETG + Matte PLA+', '3-5 business days', 12, 'in_stock', 'Pan-India insured fragile shipping',
  1, 1, 1, 1, 1, 0
),
(
  7, 9, 'AAK-WAL-007', 'Sample: Parametric Backlit LED Wall Relief', 'parametric-backlit-led-wall-relief',
  'Architectural circular relief wall panel with integrated warm amber LED halo.',
  'An architectural focal piece for living rooms, studios, and reception walls. Precision wave ribs create shifting light and shadow throughout the day, and a concealed warm LED strip illuminates the perimeter at night.',
  '{"Diameter":"36 cm standard (custom up to 50 cm)","Lighting":"12V warm LED adapter included","Mounting":"Keyhole wall mount ready","Power":"2-pin India adapter included"}',
  2999.00, NULL, '36 × 36 × 3.2 cm', 620,
  '["Charcoal & Bronze","Ivory & Terracotta","Warm Sand"]',
  'Matte PLA+ & PETG', '5-7 business days', 6, 'made_to_order', 'Ships flat in custom foam-lined carton',
  1, 1, 0, 1, 1, 0
),
(
  8, 7, 'AAK-DSK-008', 'Sample: Modular Architectural Desk Organizer Set', 'modular-architectural-desk-organizer-set',
  'Magnetic modular pen caddy, phone dock, and catch-all tray in warm terracotta and stone.',
  'Bring studio calm to your workspace. Each module snaps neatly onto the architectural base tray, keeping pens, business cards, earbuds, and your smartphone organized with tactile ribbed geometry.',
  '{"Pieces":"Base tray + ribbed pen cup + phone dock","Alignment":"Concealed neodymium magnets","Grip":"Anti-slip cork pads underneath","Material":"Durable PETG/PLA+"}',
  1249.00, 999.00, '24 × 13 × 11 cm', 310,
  '["Terracotta & Sand","Charcoal & Bronze","All Ivory"]',
  'Matte PLA+', '3-4 business days', 18, 'in_stock', 'Dispatched within 48 hours',
  1, 0, 1, 1, 1, 0
),
(
  9, 1, 'AAK-DEC-009', 'Sample: Helix Architectural Sculptural Vase', 'helix-architectural-sculptural-vase',
  'Continuous spiral ribbed vase with natural sandstone-to-terracotta tonal transition.',
  'Inspired by parametric architecture, the Helix Sculptural Vase showcases crisp continuous spiral ribs that catch natural daylight effortlessly. Ideal for dried botanicals, pampas grass, or standing solo as a minimalist shelf accent.',
  '{"Usage":"Dried botanicals & sculptural décor","Height":"23 cm","Wall Thickness":"3.2 mm rigid shell","Finish":"Matte ceramic-feel texture"}',
  1399.00, NULL, '13 × 13 × 23 cm', 260,
  '["Ivory & Terracotta","Matte Sand","Charcoal Slate"]',
  'Ceramic-Matte PLA', '3-4 business days', 15, 'in_stock', 'Dispatched in 2-3 business days',
  0, 1, 0, 1, 1, 0
),
(
  10, 3, 'AAK-GFT-010', 'Sample: Illuminated Custom Photo Lithophane Frame', 'illuminated-custom-photo-lithophane-frame',
  'Your photograph transformed into a 3D-printed backlit lithophane keepsake on a bronze stand.',
  'Upload any treasured portrait, wedding moment, or pet photograph. We convert depth and tonal contrast into a precision 3D relief panel that looks understated in daylight and reveals photographic clarity when warmly backlit.',
  '{"Backlight":"USB-C warm LED panel included","Resolution":"0.08 mm ultra-fine relief","Stand":"Matte bronze architectural cradle","Ideal For":"Anniversaries, birthdays & weddings"}',
  1199.00, 949.00, '15 × 15 × 4 cm', 230,
  '["Bronze Stand","Charcoal Stand","Ivory Stand"]',
  'Ivory Lithophane PLA+', '3-5 business days', 30, 'made_to_order', 'Carefully inspected under backlight before dispatch',
  1, 1, 1, 1, 1, 0
),
-- Expanded Studio Collection (Products 11-46 distributed across all 10 categories)
(
  11, 1, 'AAK-DEC-011', 'Fluted Minimalist Wave Planter Pot', 'fluted-minimalist-wave-planter-pot',
  'Sculpted organic ripple planter in warm matte ivory PLA+ for indoor succulents and desk greenery.',
  'Precision-printed with flowing vertical ripples and an integrated drainage saucer, this lightweight ceramic-feel planter elevates tabletops, bookshelves, and studio corners.',
  '{"Drainage":"Integrated bottom saucer","Material":"Moisture-safe PLA+","Finish":"Matte ceramic feel","Use":"Indoor succulents & small houseplants"}',
  599.00, 499.00, '12 × 12 × 11.5 cm', 165,
  '["Warm Ivory","Sandstone Beige","Terracotta Matte","Charcoal"]',
  'Matte PLA+', '2-3 business days', 25, 'in_stock', 'Dispatched within 48 hours',
  1, 0, 1, 1, 0, 0
),
(
  12, 1, 'AAK-DEC-012', 'Eternal 3D Printed Rose in Illuminated Dome', 'eternal-3d-printed-rose-illuminated-dome',
  'Multi-petal 3D-printed red rose nestled inside a warm fairy-lit glass dome on a walnut plinth.',
  'A timeless keepsake rose crafted layer-by-layer with delicate curled petals and leaves that never wilt, illuminated by warm ambient micro-LED lights inside a clear display cloche.',
  '{"Lighting":"Warm micro-LED fairy lights (USB/battery)","Base":"Walnut-toned turned pedestal","Enclosure":"Clear display dome","Occasion":"Anniversaries, Proposals & Corporate Gifting"}',
  1499.00, 1199.00, '13 × 13 × 22 cm', 390,
  '["Classic Crimson & Walnut","Blush Pink & Ivory","Golden Bronze"]',
  'Silk & Matte PLA+', '3-4 business days', 18, 'in_stock', 'Cushioned fragile-safe packaging',
  1, 1, 0, 1, 0, 0
),
(
  13, 1, 'AAK-DEC-013', 'Architectural Zodiac Sign Relief Stand', 'architectural-zodiac-sign-relief-stand',
  'Medallion tabletop zodiac sculpture featuring crisp celestial constellations in antique bronze & charcoal.',
  'Custom-printed for any of the 12 zodiac signs with raised astrological symbols around a beveled circular frame and stable display stand.',
  '{"Variants":"All 12 Zodiac Signs available","Finish":"Antique Bronze on Charcoal","Thickness":"1.4 cm solid relief","Mounting":"Tabletop cradle included"}',
  899.00, 749.00, '16 × 4 × 17 cm', 190,
  '["Antique Bronze & Charcoal","Ivory & Gold","Matte Black & Silver"]',
  'Bronze Silk PLA', '2-4 business days', 30, 'made_to_order', 'Dispatched in 3-4 business days',
  1, 0, 0, 1, 0, 0
),
(
  14, 2, 'AAK-MIN-014', 'Full-Color 3D Printed Custom Family Miniature', 'full-color-3d-printed-custom-family-miniature',
  'Lifelike full-color custom 3D family miniature printed from your photograph on a studio display base.',
  'Turn your cherished family portrait into a vibrant multi-person physical keepsake. Our digital sculptors model facial likeness, traditional or modern attire, and posture before high-resolution printing and finishing on a weighted circular pedestal.',
  '{"Personalization":"Sculpted directly from your uploaded photo","Proofing":"Digital 3D render shared before print","Base":"Matte circular studio plinth","Lead Time":"7-10 business days"}',
  4999.00, NULL, '18 × 14 × 22 cm', 480,
  '["Full-Color Studio Finish","Antique Sandstone Finish"]',
  'High-Detail Resin / Multi-Color Composite', '7-10 business days', 10, 'made_to_order', 'Includes digital preview & insured courier',
  1, 1, 1, 1, 0, 0
),
(
  15, 2, 'AAK-MIN-015', 'Custom Bride & Groom Wedding Miniature Couple', 'custom-bride-groom-wedding-miniature-couple',
  'Personalized Indian wedding couple figurine dressed in sherwani and bridal lehenga from your photos.',
  'Designed as a showstopping sangeet centerpiece, anniversary surprise, or wedding keepsake. Upload your couple photo and we tailor outfits, jewelry accents, and poses onto a clean circular plinth.',
  '{"Attire":"Custom Indian bridal & groom detailing","Preview":"3D proof approval prior to printing","Base":"Engraved circular pedestal","Care":"Dust softly with dry brush"}',
  3799.00, 3499.00, '15 × 12 × 18 cm', 350,
  '["Classic Ivory & Crimson","Gold & Pastel Pink","Custom Outfit Colors"]',
  'High-Detail Resin / PLA+', '6-8 business days', 12, 'made_to_order', 'Foam-fitted keepsake gift box',
  1, 1, 0, 1, 0, 0
),
(
  16, 2, 'AAK-MIN-016', 'Low-Poly Geometric Pet / Dog Figurine', 'low-poly-geometric-pet-dog-figurine',
  'Sculpted faceted Golden Retriever / pet statue crafted in warm sandstone-gold PLA.',
  'A modern geometric tribute to your furry companion. Printed with clean polygonal planes that catch warm studio light across desks, bookshelves, and entry consoles.',
  '{"Style":"Faceted low-poly art","Finish":"Warm sandstone gold","Size":"14 cm tall","Weight":"Approx. 180 g"}',
  849.00, 699.00, '10 × 12 × 14 cm', 180,
  '["Sandstone Gold","Warm Ivory","Matte Charcoal","Terracotta"]',
  'Matte PLA+', '2-3 business days', 20, 'in_stock', 'Dispatched within 48 hours',
  1, 0, 0, 1, 0, 0
),
(
  17, 2, 'AAK-MIN-017', 'Chibi Wizard Collectible Desk Figurine', 'chibi-wizard-collectible-desk-figurine',
  'Charming stylized wizard miniature figurine with crisp round glasses and striped scarf detail.',
  'A playful collectible for bookshelves, gaming setups, and kids study desks. Multi-part precision printed and assembled with clean matte-satin surface quality.',
  '{"Height":"12 cm collectible scale","Finish":"Multi-color matte PLA+","Base":"Flat standing boots","Audience":"Collectors, Teens & Kids"}',
  749.00, 599.00, '8 × 7 × 12 cm', 130,
  '["Classic Wizard Palette"]',
  'Multi-Color PLA+', '3-4 business days', 15, 'in_stock', 'Ships in protective bubble sleeve',
  0, 0, 0, 1, 0, 0
),
(
  18, 2, 'AAK-MIN-018', 'Precision 3D Scale Sports Car Model', 'precision-3d-scale-sports-car-model',
  'Aerodynamic supercar display miniature with crisp wheel arches, diffuser, and glossy crimson finish.',
  'Crafted for automotive enthusiasts and young collectors, this streamlined 3D-printed sports car model brings sleek silhouette lines to office desks and display cabinets.',
  '{"Scale":"1:28 tabletop display","Finish":"Gloss Crimson & Charcoal","Wheels":"Integrated display rims","Length":"16 cm"}',
  999.00, 849.00, '16 × 7.5 × 4.5 cm', 145,
  '["Racing Crimson","Matte Obsidian","Warm Burnt Orange","Pearl Ivory"]',
  'Silk & Gloss PLA+', '3-4 business days', 16, 'in_stock', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  19, 3, 'AAK-GFT-019', 'Personalized Spotify-Style Song & Photo Plaque', 'personalized-spotify-song-photo-plaque',
  'Custom 3D-framed song & portrait memory plaque on a solid walnut-toned display cradle.',
  'Pair your favorite couple or friendship photograph with your special song title, artist name, and scannable soundwave bar. Mounted on a warm wooden-toned base for desks and bedside tables.',
  '{"Customization":"Photo + Song Title + Artist Name","Stand":"Walnut-finish display base","Material":"Matte Charcoal & Ivory PLA+","Gift Box":"Ready to gift"}',
  949.00, 799.00, '14 × 4.5 × 19 cm', 210,
  '["Charcoal & Walnut Stand","Ivory & Bronze Stand"]',
  'Matte PLA+', '3-5 business days', 30, 'made_to_order', 'Dispatched in 3-5 business days',
  1, 1, 1, 1, 0, 0
),
(
  20, 3, 'AAK-GFT-020', 'Custom Heart-Shaped Name Desk Décor', 'custom-heart-shaped-name-desk-decor',
  'Sculpted crimson heart plaque featuring raised gold script lettering on a warm pedestal.',
  'An expressive personalized gift for birthdays, Valentine’s Day, anniversaries, and room décor—custom printed with any name in bold raised metallic-gold script.',
  '{"Text":"Custom single name (up to 12 chars)","Finish":"Crimson Red & Silk Gold","Base":"Sandstone tabletop plinth","Print Time":"2-3 business days"}',
  549.00, 449.00, '14 × 4 × 13 cm', 120,
  '["Crimson & Silk Gold","Blush Pink & Ivory","Burnt Orange & Charcoal"]',
  'Matte & Silk PLA+', '2-3 business days', 40, 'made_to_order', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  21, 3, 'AAK-GFT-021', 'Bespoke Floral Wreath Wedding Name Sign', 'bespoke-floral-wreath-wedding-name-sign',
  'Intricate botanical wreath ring framing custom couple names on a sleek tabletop display base.',
  'Designed for engagement stages, wedding welcome tables, and newlywed home shelves. Custom fabricated with both partner names inside a delicate leaf-and-heart ring.',
  '{"Finish":"Antique Silk Gold","Customization":"Any two names + optional date","Base":"Detachable weighted slot base","Diameter":"24 cm standard"}',
  1299.00, 1099.00, '24 × 5 × 25 cm', 240,
  '["Silk Gold","Warm Ivory","Matte Charcoal","Antique Bronze"]',
  'Silk PLA+', '3-4 business days', 25, 'made_to_order', 'Flat-packed protective cushioning',
  1, 1, 0, 1, 0, 0
),
(
  22, 3, 'AAK-GFT-022', 'Customized Birthday Age Milestone Décor', 'customized-birthday-age-milestone-decor',
  'Bold freestanding 3D milestone number (18, 21, 25, 30, 50) layered with a custom gold script name.',
  'Celebrate milestone birthdays in style! Choose any two-digit number and overlay name to create a reusable cake-table centerpiece and bedroom keepsake.',
  '{"Height":"19 cm","Colorway":"Matte Charcoal & Silk Gold","Custom Fields":"Age Number + Name","Stand":"Integrated circular plinth"}',
  799.00, 649.00, '16 × 6 × 19 cm', 195,
  '["Charcoal & Gold","Ivory & Burnt Orange","Blush & Gold"]',
  'Matte & Silk PLA+', '2-3 business days', 35, 'made_to_order', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  23, 3, 'AAK-GFT-023', 'Custom Name 3D Cake Topper', 'custom-name-3d-cake-topper',
  'Food-safe PLA+ custom script cake topper tailored with any celebration message and name.',
  'Lightweight, rigid, and reusable 3D-printed cake topper crafted for birthdays, anniversaries, and baby showers—cleanly finished with dual food-safe stakes.',
  '{"Material":"Food-contact safe virgin PLA+","Width":"15 cm","Thickness":"4 mm rigid body","Reusable":"Wash gently with cool water"}',
  399.00, 329.00, '15 × 0.4 × 17 cm', 35,
  '["Matte Black","Silk Gold","Burnt Terracotta","Pearl Ivory"]',
  'Virgin PLA+', '1-2 business days', 60, 'made_to_order', 'Ships in rigid card sleeve',
  1, 0, 0, 1, 0, 0
),
(
  24, 3, 'AAK-GFT-024', 'Mandala Cutout Wedding & Festival Tea-Light Gift Box', 'mandala-cutout-wedding-festival-tealight-box',
  'Parametric lotus & mandala cutout lantern box with custom engraved gift tag and LED tea-light.',
  'Ideal for Diwali hampers, wedding return favours, and housewarming gifts. Projects delicate mandala shadows while carrying a custom personalized wooden-tone gift tag.',
  '{"Includes":"Lantern box + flameless LED tea-light + tag","Customization":"Custom occasion/family tag text","Bulk Orders":"Available for 25+ sets","Material":"Kraft-tone Matte PLA+"}',
  449.00, 349.00, '11 × 11 × 13 cm', 140,
  '["Warm Kraft Sand","Ivory & Gold","Terracotta"]',
  'Matte PLA+', '2-4 business days', 80, 'made_to_order', 'Ready for festive & wedding bulk orders',
  1, 0, 0, 1, 0, 0
),
(
  25, 4, 'AAK-REL-025', 'Bal Hanuman Meditating 3D Miniature Idol', 'bal-hanuman-meditating-3d-miniature-idol',
  'Serene multi-color Bal Hanuman seated in dhyana mudra on a sculpted stone-grey rock plinth.',
  'A joyful spiritual centerpiece for car dashboards, children’s study desks, home temples, and auspicious gifting. Printed in vibrant saffron-orange, gold, and stone tones with expressive fine detail.',
  '{"Finish":"Multi-color smooth satin PLA+","Base":"Textured stone rock plinth","Height":"13.5 cm","Placement":"Home mandir, car dashboard & study desk"}',
  1199.00, 999.00, '11 × 10 × 13.5 cm', 220,
  '["Traditional Saffron & Gold","Antique Bronze Edition"]',
  'Multi-Color PLA+', '2-3 business days', 22, 'in_stock', 'Cushioned protective box',
  0, 1, 1, 1, 0, 0
),
(
  26, 4, 'AAK-REL-026', 'Nagnechi Mata Ji Carved Architectural Relief Frame', 'nagnechi-mata-ji-carved-relief-frame',
  'Ornate temple-arch 3D relief frame of Maa Nagnechi in warm sandstone gold on deep charcoal backing.',
  'Intricately modeled with traditional Rajasthani-Gujarati mandir pillars, serpent canopy, and carved floral border. Ready for wall hanging or pooja room altar placement.',
  '{"Detailing":"0.10 mm fine temple relief","Contrast":"Sandstone Gold over Matte Charcoal","Mounting":"Rear keyhole hook + flat tabletop edge","Origin":"Ahmedabad, India"}',
  2299.00, 1999.00, '24 × 2.8 × 32 cm', 540,
  '["Sandstone Gold & Charcoal","Antique Bronze & Ivory"]',
  'Matte PLA+', '4-6 business days', 12, 'made_to_order', 'Double-boxed insured delivery',
  1, 1, 0, 1, 0, 0
),
(
  27, 5, 'AAK-KEY-027', 'Interlocking Couple Puzzle Keychain Set', 'interlocking-couple-puzzle-keychain-set',
  'Pair of custom-named puzzle keychains that click cleanly together as a two-piece keepsake.',
  'A tactile everyday reminder for couples and best friends—each puzzle piece carries an embossed custom name and heart accent in contrasting matte ivory and charcoal.',
  '{"Set Includes":"2 interlocking keychains + steel rings","Max Name":"10 chars per piece","Fit":"Precision snap-together joint","Material":"Tough PETG/PLA+"}',
  349.00, 279.00, '4.5 × 4.5 × 0.6 cm (each)', 28,
  '["Charcoal & Ivory","Burnt Orange & Sand","Crimson & Cream"]',
  'Matte PLA+', '1-2 business days', 60, 'made_to_order', 'Dispatched in 48 hours',
  1, 0, 1, 1, 0, 0
),
(
  28, 5, 'AAK-KEY-028', 'Best Friends Split-Heart Keychain Duo', 'best-friends-split-heart-keychain-duo',
  'Two-part interlocking heart keychain set personalized with custom names or "Best Friends" text.',
  'Designed to split cleanly into two individual keychains and reunite seamlessly. Custom printed with your choice of names or duo text and sturdy stainless split rings.',
  '{"Set":"2 matching split-heart halves","Hardware":"Stainless steel keyrings","Finish":"Coral Terracotta & Warm Ivory","Durability":"Impact-resistant infill"}',
  329.00, 269.00, '5.5 × 5 × 0.6 cm (paired)', 26,
  '["Coral & Ivory","Burnt Orange & Charcoal","Sage & Sand"]',
  'Matte PLA+', '1-2 business days', 50, 'made_to_order', 'Dispatched in 48 hours',
  1, 0, 0, 1, 0, 0
),
(
  29, 5, 'AAK-KEY-029', 'Custom Pet Bone Name Tag & Mini Statue Combo', 'custom-pet-bone-name-tag-mini-statue-combo',
  'Personalized dog bone collar tag (with name & phone) paired with a charming desk pet figurine.',
  'Keep your pet safe and celebrate their personality—includes a lightweight weatherproof PETG bone tag printed with your pet’s name and contact number, plus a matching desk figurine.',
  '{"Tag Material":"Weatherproof PETG","Back Text":"Optional owner mobile number","Combo":"Collar tag + matching 10 cm pet figurine","Weight":"Tag weighs just 8 g"}',
  699.00, 579.00, 'Tag: 5 × 2.5 cm • Figurine: 10 cm', 145,
  '["Golden Sandstone","Terracotta & Cream","Charcoal & Ivory"]',
  'PETG + Matte PLA+', '3-4 business days', 25, 'made_to_order', 'Dispatched in 3-4 business days',
  1, 0, 0, 1, 0, 0
),
(
  30, 6, 'AAK-LMP-030', '3D Printed Textured Moon Lamp with Wooden Stand', '3d-printed-textured-moon-lamp-wooden-stand',
  'High-resolution lunar surface globe glowing in warm amber light atop an architectural wooden cradle.',
  'Modeled from real lunar topography data and printed seamlessly as a translucent shell. Glows softly in warm bedside amber with a geometric interlocking stand and Indian USB/plug power cable.',
  '{"Surface":"NASA topographic crater relief","Lighting":"Warm 2700K LED / Touch Dimmer","Stand":"Crossed walnut-finish geometric cradle","Power":"USB-C + India adapter compatible"}',
  1499.00, 1199.00, '15 cm / 18 cm diameter', 320,
  '["Warm Moon Ivory"]',
  'Lithophane PLA+', '2-3 business days', 20, 'in_stock', 'Foam-cushioned fragile box',
  1, 1, 1, 1, 0, 0
),
(
  31, 6, 'AAK-LMP-031', 'Circular Couple Photo Lithophane Night Lamp', 'circular-couple-photo-lithophane-night-lamp',
  'Illuminated circular lithophane portrait disc resting on a solid walnut-toned LED base.',
  'Your favorite photograph comes alive with warm golden depth whenever switched on. An unforgettable personalized bedside lamp for weddings, anniversaries, and parent gifts.',
  '{"Photo Input":"Any clear portrait JPG/PNG","Diameter":"16 cm illuminated disc","Base":"Walnut-finish LED cradle with switch","Resolution":"0.08 mm fine relief"}',
  1399.00, 1149.00, '16 × 6 × 17.5 cm', 280,
  '["Walnut Base + Warm White LED","Charcoal Base + Warm White LED"]',
  'Lithophane PLA+', '3-5 business days', 30, 'made_to_order', 'Tested under light before shipping',
  1, 1, 0, 1, 0, 0
),
(
  32, 7, 'AAK-DSK-032', 'Faceted Geometric Multi-Compartment Desk Organizer', 'faceted-geometric-multi-compartment-desk-organizer',
  'Sculpted polyhedral 3-tier desktop caddy for pens, phone, sticky notes, and everyday studio tools.',
  'Printed in warm sandstone-beige matte PLA+ with crisp diamond facets that add architectural warmth to minimal workspaces.',
  '{"Compartments":"3 tiered slots (pens, phone, accessories)","Finish":"Sandstone Matte","Grip":"Anti-slip base pads","Dimensions":"15 × 13 × 13.5 cm"}',
  899.00, 749.00, '15 × 13 × 13.5 cm', 240,
  '["Warm Sandstone","Matte Charcoal","Burnt Terracotta","Ivory"]',
  'Matte PLA+', '2-3 business days', 25, 'in_stock', 'Dispatched within 48 hours',
  1, 0, 0, 1, 0, 0
),
(
  33, 7, 'AAK-DSK-033', 'Architectural Custom Business Card Holder', 'architectural-custom-business-card-holder',
  'Faceted sandstone desktop visiting card stand holding up to 50 standard business cards.',
  'Designed for reception desks, founders, and architects—pairs crisp geometric facets on the outer face with an optional front logo or name embossing.',
  '{"Capacity":"Up to 50 standard visiting cards","Slot Width":"9.4 cm wide","Finish":"Sandstone Beige Matte","Optional":"Custom brand text on base"}',
  499.00, 399.00, '10.5 × 5 × 6.5 cm', 95,
  '["Sandstone Beige","Matte Charcoal","Antique Bronze"]',
  'Matte PLA+', '2-3 business days', 40, 'in_stock', 'Dispatched in 48 hours',
  1, 0, 0, 1, 0, 0
),
(
  34, 7, 'AAK-DSK-034', 'Executive Tiered Pen & Phone Studio Caddy', 'executive-tiered-pen-phone-studio-caddy',
  'Clean architectural desk caddy with vertical phone dock, pen well, and front visiting card pocket.',
  'Keeps your primary smartphone upright for notifications while organizing fountain pens, styluses, and cards in one sturdy weighted footprint.',
  '{"Slots":"Phone dock + dual pen section + front card slot","Material":"Rigid PETG/PLA+","Weight":"275 g weighted base","Use":"Executive desks & home offices"}',
  1099.00, 899.00, '14 × 12 × 13 cm', 275,
  '["Warm Taupe Sand","Charcoal & Bronze","Ivory & Terracotta"]',
  'Matte PLA+', '2-4 business days', 20, 'in_stock', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  35, 8, 'AAK-FNC-035', 'Hollow Book Secret Storage Box (5mm Thick Walls)', 'hollow-book-secret-storage-box',
  'Sturdy 5mm thick-walled hardcover book safe with concealed interior cavity for valuables & keys.',
  'Engineered from our signature reinforced 5mm wall geometry (`book_5mm_tick_walls_extra_space`) for extra interior storage volume and rigid bookshelf disguise. Ideal for storing spare keys, watches, cards, and keepsakes discreetly.',
  '{"Wall Thickness":"5.0 mm heavy-duty shell","Closure":"Precision friction-fit hinged lid","Cavity":"Extra-deep interior storage","Use":"Bookshelf disguise & desk organizer"}',
  949.00, 799.00, '21 × 15 × 5.2 cm', 360,
  '["Obsidian & Bronze Spine","Classic Ivory & Gold","Burnt Terracotta"]',
  'Reinforced PETG / PLA+', '3-4 business days', 15, 'made_to_order', 'Dispatched in 3-4 business days',
  1, 0, 0, 1, 0, 0
),
(
  36, 8, 'AAK-FNC-036', '3D Printed Tic-Tac-Toe & Snakes & Ladders Travel Set', '3d-printed-tic-tac-toe-snakes-ladders-set',
  'Tactile two-in-one tabletop strategy game boards with raised gold pieces, pawns, and 3D die.',
  'Screen-free family fun crafted in matte charcoal and warm gold PLA+. Includes raised interlocking Tic-Tac-Toe X/O tiles and a relief Snakes & Ladders board with custom colored pawns.',
  '{"Games":"Tic-Tac-Toe + Snakes & Ladders","Pieces":"9 X/O tokens + 4 pawns + 1 die","Material":"Durable PLA+","Ideal For":"Travel, Return Gifts & Family Game Night"}',
  799.00, 649.00, '16 × 16 × 2 cm', 245,
  '["Charcoal & Silk Gold","Ivory & Burnt Orange"]',
  'Matte PLA+', '2-3 business days', 24, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  37, 8, 'AAK-FNC-037', 'Interlocking Mechanical Cube & Pastel Fidget Duo', 'interlocking-mechanical-cube-pastel-fidget-duo',
  'Precision burr puzzle cube paired with a tactile flower pop-fidget spinner for focus and play.',
  'Calibrated 0.15 mm tolerances ensure crisp, satisfying mechanical movement right off the printer bed—great for desk stress relief, STEM gifting, and kids.',
  '{"Includes":"1 Interlocking Puzzle Cube + 1 Flower Fidget","Tolerance":"0.15 mm precision fit","Material":"Smooth Virgin PLA+","Age":"6+ years"}',
  549.00, 449.00, 'Cube: 6 cm • Fidget: 8.5 cm', 160,
  '["Burnt Orange & Charcoal + Pastel"]',
  'Matte PLA+', '2-3 business days', 30, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  38, 9, 'AAK-WAL-038', 'Half-Geometric Split Lion 3D Wall Relief', 'half-geometric-split-lion-3d-wall-relief',
  'Monumental sculptural lion wall panel blending organic sculpted mane flow with sharp low-poly facets.',
  'A statement architectural relief piece in warm sandstone-clay tone. High-depth 3D contours create dramatic natural highlights and shadows across living room, studio, and office walls.',
  '{"Relief Depth":"2.8 cm sculpted protrusion","Finish":"Warm Sandstone Clay Matte","Mounting":"Rear heavy-duty wall bracket slot","Resolution":"0.12 mm architectural detail"}',
  2499.00, 2099.00, '28 × 42 × 2.8 cm', 720,
  '["Warm Sandstone Clay","Matte Charcoal","Antique Bronze"]',
  'Matte PLA+', '4-6 business days', 10, 'made_to_order', 'Custom foam-padded wall-art carton',
  1, 1, 1, 1, 0, 0
),
(
  39, 9, 'AAK-WAL-039', '3D Framed Floral Filigree Butterfly Wall Art', '3d-framed-floral-filigree-butterfly-wall-art',
  '3D framed botanical butterfly relief breaking past its matte black border in antique gold filigree.',
  'Engineered at 300 × 300 × 35 mm with a 20 mm protruding floral wing that floats beyond the classic molded frame. Features intricate botanical filigree along both wings and a ready-to-hang keyhole back.',
  '{"Outer Frame":"300 × 300 × 35 mm","Wing Protrusion":"20 mm 3D relief","Colorway":"Matte Black & Antique Brushed Gold","Mount":"Integrated rear keyhole hanger"}',
  2699.00, 2299.00, '30 × 30 × 3.5 cm', 640,
  '["Black & Antique Gold","Ivory & Bronze","Charcoal & Copper"]',
  'Matte & Silk PLA+', '4-6 business days', 12, 'made_to_order', 'Foam-lined box with corner guards',
  1, 1, 0, 1, 0, 0
),
(
  40, 9, 'AAK-WAL-040', 'Royal Seven Horses Architectural 3D Relief Frame', 'royal-seven-horses-architectural-3d-relief-frame',
  'Auspicious Vastu seven-galloping-horses architectural 3D relief framed with corner scrollwork.',
  'Crafted in serene warm ivory-sandstone with deep muscular sculptural relief, classical scalloped arch trim, and a central horseshoe emblem. Designed for living rooms, foyers, and executive cabins.',
  '{"Symbolism":"7 Galloping Horses Vastu Décor","Frame":"Integrated ornate border & arch","Finish":"Warm Sandstone Ivory","Mounting":"Heavy-duty rear mounting slots"}',
  3299.00, 2799.00, '42 × 32 × 3.2 cm', 890,
  '["Sandstone Ivory","Antique Bronze","Warm Beige & Gold"]',
  'Marble-Fill & Matte PLA+', '5-7 business days', 8, 'made_to_order', 'Insured protective wooden-corner carton',
  1, 1, 0, 1, 0, 0
),
(
  41, 9, 'AAK-WAL-041', 'Minimalist Framed Galloping Horse Line Wall Art', 'minimalist-framed-galloping-horse-line-wall-art',
  'Clean architectural continuous-line galloping horse relief inside a sleek matte charcoal frame.',
  'Minimalism in motion—precision extruded 3D line contours cast subtle floating shadows against warm neutral walls. Ideal for modern apartments, hallways, and offices.',
  '{"Style":"Continuous 3D Line Silhouette","Depth":"1.8 cm shadow-gap frame","Color":"Matte Charcoal Black","Hanging":"Lightweight single-nail mount"}',
  1399.00, 1149.00, '30 × 25 × 1.8 cm', 310,
  '["Matte Charcoal","Antique Bronze","Warm Walnut Tone"]',
  'Matte PLA+', '2-3 business days', 18, 'in_stock', 'Dispatched in 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  42, 9, 'AAK-WAL-042', 'Geometric Stag Framed Wall Silhouette', 'geometric-stag-framed-wall-silhouette',
  'Low-poly faceted stag head framed in crisp architectural black outline for tabletop or wall display.',
  'Sharp polygonal planes give this minimalist stag sculpture dramatic depth from every angle. Can hang effortlessly on a wall or stand upright on a console shelf.',
  '{"Placement":"Dual wall-mount or shelf stand","Finish":"Matte Obsidian Black","Height":"26 cm","Weight":"240 g"}',
  1299.00, 1049.00, '18 × 8 × 26 cm', 240,
  '["Matte Obsidian","Antique Bronze","Warm Ivory"]',
  'Matte PLA+', '2-3 business days', 16, 'in_stock', 'Dispatched in 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  43, 10, 'AAK-CST-043', 'Custom Circular Family Wall Name Sign', 'custom-circular-family-wall-name-sign',
  'Personalized circular botanical family nameplate for home entrances, foyers, and housewarming gifts.',
  'Custom designed and 3D-printed with your family surname (e.g. "The Sharma Family") framed in delicate leaf tendrils. Includes both a detachable tabletop base and rear wall-mount option.',
  '{"Mounting":"Includes tabletop stand + wall mount","Font":"Hand-refined connected script","Diameter":"25 cm standard (custom up to 35 cm)","Weathering":"UV-stable PETG option available"}',
  1199.00, 949.00, '25 × 4 × 25 cm', 235,
  '["Matte Charcoal","Antique Bronze","Burnt Terracotta","Ivory & Gold"]',
  'PETG / Matte PLA+', '3-4 business days', 40, 'made_to_order', 'Dispatched in 3-4 business days',
  1, 1, 1, 1, 0, 0
),
(
  44, 10, 'AAK-CST-044', 'Custom Branded Corporate Logo Desk Stand', 'custom-branded-corporate-logo-desk-stand',
  'Bespoke two-tone 3D-printed company logo and tagline stand for offices, events, and studio desks.',
  'Turn your company emblem or wordmark into a sharp physical brand presence. Upload your logo SVG/PNG/PDF and specify tagline text for executive desks, podcasts, trade booths, and client gifts.',
  '{"Logo Input":"SVG, PNG, JPG, or PDF accepted","Finish":"Matte Black & Silk Gold (custom brand colors)","Bulk Pricing":"Available for 10+ corporate kits","Lead Time":"4-6 business days"}',
  1299.00, 999.00, '20 × 4.5 × 16 cm', 260,
  '["Matte Black & Silk Gold","Charcoal & Burnt Orange","Custom Brand Colorway"]',
  'Matte & Silk PLA+', '4-6 business days', 50, 'made_to_order', 'Digital layout proof sent prior to print',
  1, 1, 0, 1, 0, 0
),
(
  45, 10, 'AAK-CST-045', 'Bespoke Excellence Award & Recognition Trophy', 'bespoke-excellence-award-recognition-trophy',
  'Architectural obsidian-and-gold 3D-printed trophy customized with award title, recipient, and year.',
  'Elevated modern recognition awards for corporate milestones, hackathons, and annual galas—lightweight yet weighted at the plinth with metallic gold raised lettering and star emblem.',
  '{"Personalization":"Award title, recipient name & year","Top Emblem":"Custom star or company icon","Height":"24 cm","Bulk Orders":"Custom corporate packs available"}',
  1599.00, 1299.00, '12 × 7 × 24 cm', 330,
  '["Obsidian & Silk Gold","Bronze & Ivory"]',
  'Matte & Silk PLA+', '4-6 business days', 35, 'made_to_order', 'Individually cushioned gift boxes',
  1, 0, 0, 1, 0, 0
),
(
  46, 10, 'AAK-CST-046', 'Customized Wedding Table Number & Sangeet Prop Kit', 'customized-wedding-table-number-sangeet-prop-kit',
  'Bespoke 3D-printed wedding table number stands, Team Bride/Groom props, and event signage.',
  'Cohesive event stationery in 3D! Choose arched botanical table numbers, custom hashtag signs, or sangeet photo-booth props printed to match your wedding color palette.',
  '{"Items":"Table Number Stand or Custom Event Prop","Finish":"Warm Ivory & Silk Gold","Base":"Walnut-finish slot stand","Turnaround":"3-5 business days"}',
  599.00, 499.00, '16 × 5 × 20 cm', 150,
  '["Warm Ivory & Silk Gold","Terracotta & Cream","Charcoal & Gold"]',
  'Matte & Silk PLA+', '3-5 business days', 100, 'made_to_order', 'Bulk event pricing supported',
  1, 0, 0, 1, 0, 0
),
-- Additional Products 47-71 ensuring >=7 products in every category + diverse Home Decor flower vases
(
  47, 1, 'AAK-DEC-047', 'Origami Folded Ceramic-Matte Flower Vase', 'origami-folded-ceramic-matte-flower-vase',
  'Sharp geometric pleated origami flower vase in warm ivory ceramic-feel matte PLA+.',
  'Faceted like folded paper, this sculptural flower vase catches shifting natural daylight across every sharp ridge. Designed for dried pampas grass, eucalyptus stems, or fresh blooms with an inner sealed sleeve.',
  '{"Design":"Architectural origami facets","Finish":"Ceramic-feel Warm Ivory Matte","Height":"22 cm","Use":"Dried botanicals & fresh stems"}',
  1199.00, 999.00, '14 × 14 × 22 cm', 240,
  '["Warm Ivory","Sandstone Beige","Matte Charcoal","Terracotta"]',
  'Ceramic-Matte PLA+', '2-3 business days', 20, 'in_stock', 'Dispatched within 48 hours',
  1, 1, 1, 1, 0, 0
),
(
  48, 1, 'AAK-DEC-048', 'Fluted Amphora Tall Flower Vase', 'fluted-amphora-tall-flower-vase',
  'Classical twin-handle amphora flower vase reimagined with crisp vertical 3D-printed flutes.',
  'Blending ancient Mediterranean amphora proportions with modern terracotta additive manufacturing, this tall statement vase anchors entryway consoles, dining tables, and corner pedestals.',
  '{"Silhouette":"Twin-handle fluted amphora","Finish":"Burnt Terracotta Matte","Height":"26 cm","Wall Thickness":"3.6 mm thick shell"}',
  1599.00, 1349.00, '18 × 15 × 26 cm', 310,
  '["Burnt Terracotta","Warm Ivory","Antique Bronze"]',
  'Matte PLA+', '3-4 business days', 15, 'in_stock', 'Foam-cushioned protective shipping',
  1, 1, 0, 1, 0, 0
),
(
  49, 1, 'AAK-DEC-049', 'Nordic Ribbed Arch Double-Loop Flower Vase', 'nordic-ribbed-arch-double-loop-flower-vase',
  'Interlocking twin-arch modern flower vase in warm ivory and antique bronze for sculptural stems.',
  'A contemporary centerpiece pairing two asymmetric ribbed arch vessels on an integrated plinth—ideal for minimalist living rooms, bookshelves, and architectural studio styling.',
  '{"Configuration":"Dual-arch interlocking flower vase","Finish":"Ivory & Bronze Matte","Width":"24 cm","Ideal For":"Eucalyptus, dried florals & pampas"}',
  1299.00, 1099.00, '24 × 8 × 21 cm', 285,
  '["Ivory & Bronze","Terracotta & Sand","Charcoal & Ivory"]',
  'Matte PLA+', '2-4 business days', 18, 'in_stock', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  50, 1, 'AAK-DEC-050', 'Voronoi Lattice Modern Flower Vase', 'voronoi-lattice-modern-flower-vase',
  'Organic cellular Voronoi outer sculpture housing a removable waterproof terracotta flower insert.',
  'An unmistakable showcase of 3D printing geometry—an intricate lace-like Voronoi exoskeleton wraps a watertight inner cylinder so you can display fresh flowers effortlessly and clean it in seconds.',
  '{"Inner Core":"Waterproof removable PETG cylinder","Outer Cage":"Ivory Voronoi lattice","Height":"23 cm","Care":"Rinse inner insert with cool water"}',
  1449.00, 1199.00, '15 × 15 × 23 cm', 270,
  '["Ivory & Terracotta Core","Charcoal & Bronze Core","All Warm Ivory"]',
  'PLA+ & Waterproof PETG', '3-4 business days', 14, 'made_to_order', 'Dispatched in 3-4 business days',
  1, 1, 0, 1, 0, 0
),
(
  51, 4, 'AAK-REL-051', 'Meditating Adiyogi Shiva Bust Idol', 'meditating-adiyogi-shiva-bust-idol',
  'Iconic serene Adiyogi Lord Shiva sculpture in deep matte charcoal with bronze crescent accent.',
  'Crafted with peaceful meditative geometry, fine tripundra lines, and a weighted cream-stone plinth—suited for meditation corners, study desks, home mandirs, and housewarming gifts.',
  '{"Height":"19 cm","Finish":"Matte Charcoal & Bronze","Base":"Weighted ivory pedestal","Resolution":"0.12 mm fine print"}',
  1699.00, 1399.00, '16 × 12 × 19 cm', 320,
  '["Matte Charcoal & Bronze","Antique Bronze","Warm Sandstone"]',
  'Matte PLA+', '3-4 business days', 16, 'in_stock', 'Insured protective packaging',
  0, 1, 1, 1, 0, 0
),
(
  52, 4, 'AAK-REL-052', 'Om & Lotus Backlit Mandir Diya Stand', 'om-lotus-backlit-mandir-diya-stand',
  'Circular lotus-and-halo mandir tea-light stand casting serene warm light in pooja spaces.',
  'Features a sculpted crimson-terracotta lotus nested inside an antique bronze halo ring with a safe front cradle for a flameless LED or brass tea-light diya.',
  '{"Includes":"Frameless LED tea-light included","Base":"Antique bronze plinth","Height":"21 cm","Use":"Mandir altar & festive décor"}',
  899.00, 749.00, '17 × 7 × 21 cm', 210,
  '["Charcoal & Terracotta Lotus","Ivory & Antique Gold"]',
  'PETG & Matte PLA+', '2-3 business days', 24, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  53, 4, 'AAK-REL-053', 'Antique Bronze Trishul & Damaru Desk Sculpture', 'antique-bronze-trishul-damaru-desk-sculpture',
  'Detailed sacred Trishul and Damaru miniature mounted on a charcoal architectural display base.',
  'A refined spiritual desk and dashboard emblem combining metallic antique-bronze prongs with a hand-finished terracotta damaru accent.',
  '{"Height":"20 cm","Finish":"Antique Silk Bronze","Base":"Charcoal rectangular plinth","Weight":"165 g"}',
  1099.00, 899.00, '12 × 6 × 20 cm', 165,
  '["Antique Bronze & Charcoal","Silk Gold & Ivory"]',
  'Bronze Silk PLA+', '2-3 business days', 18, 'in_stock', 'Dispatched in 2-3 business days',
  0, 0, 0, 1, 0, 0
),
(
  54, 4, 'AAK-REL-054', 'Carved Peacock Feather Flute Krishna Stand', 'carved-peacock-feather-flute-krishna-stand',
  'Symbolic Bansuri flute & Morpankh peacock-feather devotional showpiece on a serene plinth.',
  'Celebrates Janmashtami and everyday devotion with an angled metallic-bronze bansuri resting on carved pillars beneath an emerald-and-gold peacock feather crest.',
  '{"Width":"20 cm","Finish":"Silk Bronze & Emerald Matte","Placement":"Pooja shelf, living room console & gifting"}',
  1299.00, 1049.00, '20 × 8 × 18 cm', 215,
  '["Bronze & Emerald Morpankh","Warm Ivory & Gold"]',
  'Multi-Color Silk PLA+', '3-4 business days', 15, 'in_stock', 'Foam-cushioned gift box',
  0, 0, 0, 1, 0, 0
),
(
  55, 5, 'AAK-KEY-055', 'Custom Car & Bike Number Plate Keychain', 'custom-car-bike-number-plate-keychain',
  'Miniature 3D-printed replica of your vehicle registration number plate with crisp IND badge.',
  'Personalize with your exact car or motorcycle registration number in high-contrast raised lettering—tough, scratch-resistant PETG built for daily pockets and rides.',
  '{"Material":"High-impact PETG","Customization":"Any vehicle registration number","Ring":"Heavy-duty split steel ring","Dimensions":"6.8 × 2.4 × 0.5 cm"}',
  299.00, 249.00, '6.8 × 2.4 × 0.5 cm', 16,
  '["Classic White & Black","Charcoal & Burnt Orange","Yellow Commercial Plate"]',
  'PETG', '1-2 business days', 100, 'made_to_order', 'Dispatched within 48 hours',
  1, 0, 1, 1, 0, 0
),
(
  56, 5, 'AAK-KEY-056', 'Rotating Planetary Gear Fidget Keychain', 'rotating-planetary-gear-fidget-keychain',
  'Print-in-place working planetary gear mechanism keychain that spins smoothly in your hand.',
  'A tactile engineering fidget and everyday keychain rolled into one—precision herringbone gears rotate effortlessly inside a burnt-orange and bronze housing.',
  '{"Mechanism":"Working planetary gear train","Tolerance":"0.15 mm smooth spin","Diameter":"4.8 cm","Material":"Durable PETG/PLA+"}',
  279.00, 219.00, '4.8 × 4.8 × 1.1 cm', 24,
  '["Charcoal, Terracotta & Bronze","Ivory & Burnt Orange"]',
  'PLA+ / PETG', '1-2 business days', 45, 'in_stock', 'Ready to ship in 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  57, 5, 'AAK-KEY-057', 'Personalized Luggage & Backpack Monogram Tag', 'personalized-luggage-backpack-monogram-tag',
  'Heavy-duty 3D-printed travel bag tag with custom initials monogram and concealed contact slot.',
  'Identify suitcases, camera bags, and laptop backpacks instantly with bold terracotta framing, custom raised initials, and a sturdy loop strap.',
  '{"Customization":"Up to 3 Monogram Initials + Name","Material":"Weatherproof PETG","Includes":"Flexible loop strap","Weight":"32 g"}',
  349.00, 289.00, '6.5 × 9.5 × 0.6 cm', 32,
  '["Terracotta & Ivory","Charcoal & Bronze","Sandstone & Black"]',
  'PETG', '2-3 business days', 50, 'made_to_order', 'Dispatched in 2-3 business days',
  1, 0, 0, 1, 0, 0
),
(
  58, 6, 'AAK-LMP-058', 'Origami Faceted Pleated Table Lamp', 'origami-faceted-pleated-table-lamp',
  'Architectural pleated origami lampshade glowing with warm diffused ambiance on a bronze base.',
  'Inspired by Nordic paper lanterns, the translucent matte ivory shade folds light into crisp geometric facets—complete with an Indian 2-pin plug, switch, and warm LED bulb.',
  '{"Light":"Warm 2700K LED bulb included","Cord":"1.5m switchable Indian plug","Shade":"Translucent Ivory PLA+","Base":"Matte Bronze"}',
  1799.00, 1499.00, '18 × 18 × 26 cm', 410,
  '["Warm Ivory & Bronze","Warm Ivory & Charcoal"]',
  'Translucent PLA+ & PETG', '3-4 business days', 14, 'in_stock', 'Insured fragile shipping',
  1, 1, 0, 1, 0, 0
),
(
  59, 6, 'AAK-LMP-059', 'Spiral Ribbon Warm Bedside Lamp', 'spiral-ribbon-warm-bedside-lamp',
  'Fluid sculptural ribbon lamp emitting gentle indirect glow for calm bedrooms and reading corners.',
  'A continuous sweeping 3D-printed ribbon wraps warm LED light softly without glare, turning your nightstand or studio shelf into a quiet architectural statement.',
  '{"Lighting":"Concealed warm LED strip (220V adapter)","Height":"25 cm","Finish":"Matte Ivory & Terracotta accent","Voltage":"India 220-240V"}',
  1649.00, 1399.00, '16 × 16 × 25 cm', 340,
  '["Ivory & Terracotta Glow","All Warm Ivory","Charcoal & Amber"]',
  'PETG + PLA+', '3-5 business days', 12, 'made_to_order', 'Tested and foam-packed',
  0, 0, 0, 1, 0, 0
),
(
  60, 6, 'AAK-LMP-060', 'Hexagonal Honeycomb Ambient Tea-Light Lantern', 'hexagonal-honeycomb-ambient-tea-light-lantern',
  'Geometric hexagonal table lantern with glowing amber panels and charcoal architectural frame.',
  'Compact mood lighting for dining tables, balconies, and festive corners—pairs crisp hexagonal framing with warm amber light diffusers and an included rechargeable/LED tea-light.',
  '{"Height":"17 cm","Includes":"Warm LED tea-light","Material":"Heat-safe PETG + Ivory Diffuser","Weight":"190 g"}',
  749.00, 599.00, '14 × 12 × 17 cm', 190,
  '["Charcoal & Bronze","Terracotta & Ivory"]',
  'PETG', '2-3 business days', 25, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  61, 6, 'AAK-LMP-061', 'Floating Crescent Moon & Star Night Lamp', 'floating-crescent-moon-star-night-lamp',
  'Sleek charcoal crescent silhouette cradling a glowing textured mini moon sphere.',
  'A poetic nightlight for nurseries, bedrooms, and thoughtful gifting—combines a finely detailed lunar sphere with a balanced matte crescent frame and bronze plinth.',
  '{"Power":"USB powered warm LED (cable included)","Height":"21 cm","Finish":"Charcoal Crescent & Ivory Moon","Switch":"Inline toggle switch"}',
  1349.00, 1099.00, '15 × 9 × 21 cm', 250,
  '["Charcoal & Bronze Base","All Ivory & Gold"]',
  'PLA+', '3-4 business days', 16, 'in_stock', 'Cushioned gift packaging',
  0, 0, 0, 1, 0, 0
),
(
  62, 7, 'AAK-DSK-062', 'Minimalist Headphone & Watch Studio Stand', 'minimalist-headphone-watch-studio-stand',
  'Contoured over-ear headphone stand with integrated smartwatch charging dock and base catch-all.',
  'Protect your headphone headband cushion while keeping your desk clutter-free—features a curved terracotta cradle, weighted base tray, and optional side watch pedestal.',
  '{"Compatibility":"All over-ear headphones + smartwatch","Finish":"Charcoal, Terracotta & Sand","Base":"Anti-slip cork pad","Height":"25 cm"}',
  1199.00, 949.00, '16 × 13 × 25 cm', 320,
  '["Charcoal & Terracotta","Warm Ivory & Bronze"]',
  'Rigid PETG / PLA+', '2-4 business days', 18, 'in_stock', 'Dispatched in 48 hours',
  1, 1, 0, 1, 0, 0
),
(
  63, 7, 'AAK-DSK-063', 'Weighted Architectural Pen & Stylus Rest Tray', 'weighted-architectural-pen-stylus-rest-tray',
  'Low-profile precision valet tray holding fountain pens, Apple Pencil, and everyday keys.',
  'Milled-look rounded channels keep two writing instruments and small studio hardware neatly staged right below your monitor or keyboard.',
  '{"Capacity":"2-3 pens/styluses + accessory channel","Finish":"Matte Charcoal & Bronze","Dimensions":"21 × 9 × 2.4 cm","Grip":"Silicone feet"}',
  549.00, 449.00, '21 × 9 × 2.4 cm', 145,
  '["Charcoal & Bronze","Warm Sandstone","All Terracotta"]',
  'Matte PLA+', '2-3 business days', 30, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  64, 7, 'AAK-DSK-064', 'Magnetic Cable Anchor & Desk Clip Set (4-Pack)', 'magnetic-cable-anchor-desk-clip-set',
  'Set of 4 weighted snap-in desk cable clips keeping USB-C and lightning cords neatly anchored.',
  'End tangled charging cables behind your desk—each architectural block snaps cleanly onto standard 3–5 mm cables and anchors firmly onto the included desk dock bar.',
  '{"Set":"4 color-coded anchors + dock strip","Cable Fit":"3 mm to 5 mm cords","Attachment":"Removable 3M desk strip included","Material":"PETG"}',
  399.00, 329.00, '18 × 4 × 3 cm (set)', 95,
  '["Studio Earth Tones (4-Pack)","All Matte Charcoal"]',
  'PETG', '1-2 business days', 40, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  65, 8, 'AAK-FNC-065', 'Self-Watering Geometric Kitchen Herb Planter', 'self-watering-geometric-kitchen-herb-planter',
  'Two-piece capillary self-watering planter keeping basil, mint, and indoor herbs hydrated for days.',
  'Engineered with a concealed charcoal water reservoir below an ivory growing pot and cotton wick channel—perfect for sunny kitchen sills and busy plant lovers.',
  '{"Reservoir":"350 ml bottom water tank","Refill":"Side spout included","Material":"Watertight PETG","Size":"14 × 14 × 15 cm"}',
  699.00, 549.00, '14 × 14 × 15 cm', 230,
  '["Ivory & Charcoal + Terracotta Rim","All Sandstone"]',
  'Watertight PETG', '2-3 business days', 22, 'in_stock', 'Dispatched in 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  66, 8, 'AAK-FNC-066', 'Modular Honeycomb Wall Pegboard & Hook Kit', 'modular-honeycomb-wall-pegboard-hook-kit',
  'Expandable 3D-printed studio pegboard panel with snap-in tool hooks and floating mini shelf.',
  'Organize craft tools, keys, sunglasses, or desk gear vertically—includes one rigid pegboard tile, 3 burnt-orange J-hooks, and a modular bronze catch shelf.',
  '{"Includes":"1 Pegboard Panel + 3 Hooks + 1 Shelf","Mounting":"Screw or heavy-duty tape slots","Expandable":"Interlocks with multiple tiles","Material":"Strong PETG"}',
  1099.00, 899.00, '26 × 26 × 8 cm', 380,
  '["Sandstone Board + Terracotta/Bronze","Charcoal Board + Terracotta"]',
  'PETG', '3-4 business days', 16, 'in_stock', 'Dispatched in 2-3 business days',
  0, 0, 0, 1, 0, 0
),
(
  67, 8, 'AAK-FNC-067', 'Ergonomic Multi-Angle Foldable Tablet & Phone Stand', 'ergonomic-multi-angle-foldable-tablet-phone-stand',
  'Heavy-duty notched 3D-printed stand supporting iPads, Kindles, and phones across 4 viewing angles.',
  'Built with thick structural ribs and a pass-through charging channel so your tablet or smartphone sits securely in portrait or landscape mode for video calls and sketching.',
  '{"Supports":"Phones & Tablets up to 12.9 inch","Angles":"4 stepped ergonomic tilt slots","Material":"High-infill PETG","Foldable":"Flat-pack travel ready"}',
  649.00, 499.00, '14 × 13 × 16 cm', 185,
  '["Charcoal & Bronze","Terracotta & Ivory"]',
  'High-Strength PETG', '2-3 business days', 25, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  68, 9, 'AAK-WAL-068', 'Layered Mandala Sacred Geometry Wall Medallion', 'layered-mandala-sacred-geometry-wall-medallion',
  'Multi-tier concentric mandala relief wall art blending charcoal, bronze, terracotta, and ivory layers.',
  'Precision-printed stacked architectural rings create rich shadow depth across living rooms, meditation nooks, and foyers—lightweight enough to hang on any standard wall hook.',
  '{"Layers":"6-tier stepped concentric relief","Diameter":"34 cm","Finish":"Studio Earth Multi-Tone","Mounting":"Keyhole slot on back"}',
  1999.00, 1699.00, '34 × 34 × 2.5 cm', 490,
  '["Earth Tones (Charcoal/Bronze/Terracotta/Ivory)","Monochrome Ivory & Gold"]',
  'Matte PLA+', '4-5 business days', 12, 'made_to_order', 'Foam-cushioned wall-art carton',
  1, 1, 0, 1, 0, 0
),
(
  69, 10, 'AAK-CST-069', 'Custom House Number & Door Nameplate', 'custom-house-number-door-nameplate',
  'Weather-resistant custom 3D-printed flat/bungalow number and family surname door plaque.',
  'Personalize your entryway with bold raised burnt-orange house numbers and crisp surname lettering framed in charcoal and bronze UV-stable PETG.',
  '{"Material":"Weatherproof UV-stable PETG","Customization":"House Number + Family / Studio Name","Mounting":"Concealed rear mounting holes + 3M VHB","Dimensions":"26 × 16 × 1.4 cm"}',
  1399.00, 1149.00, '26 × 16 × 1.4 cm', 280,
  '["Charcoal, Bronze & Terracotta","Warm Ivory & Charcoal","All Matte Black & Gold"]',
  'Outdoor UV-PETG', '3-5 business days', 50, 'made_to_order', 'Digital layout proof shared before print',
  1, 1, 1, 1, 0, 0
),
(
  70, 10, 'AAK-CST-070', 'Custom QR Code Payment & Wi-Fi Counter Stand', 'custom-qr-code-payment-wifi-counter-stand',
  'Scannable 3D-printed raised QR code counter display for UPI payments, Wi-Fi login, or Instagram.',
  'Built for cafés, boutiques, clinics, and pop-up stalls—upload your UPI/Wi-Fi QR image or enter your UPI ID/handle and we fabricate a permanent, wipe-clean countertop stand.',
  '{"QR Types":"UPI Pay, Instagram Follow, Google Review, or Wi-Fi","Contrast":"High-scan matte contrast","Base":"Weighted bronze desk stand","Dimensions":"13 × 5.5 × 18 cm"}',
  649.00, 529.00, '13 × 5.5 × 18 cm', 180,
  '["Charcoal & Ivory + Bronze Stand","Ivory & Burnt Orange"]',
  'Matte PLA+ / PETG', '2-4 business days', 60, 'made_to_order', 'Tested with smartphone camera before dispatch',
  1, 0, 0, 1, 0, 0
),
(
  71, 10, 'AAK-CST-071', 'Bespoke Architecture Scale Model Base & Plaque', 'bespoke-architecture-scale-model-base-plaque',
  'Custom 3D-printed architectural massing model mounted on a presentation plinth with brass-tone plaque.',
  'Ideal for architects, interior designers, real estate showcases, and academic thesis presentations—upload your CAD/STL/3MF massing or sketch to receive a clean monochrome presentation model.',
  '{"Scale":"1:100 / 1:200 custom architectural scale","Finish":"Sandstone Ivory Architectural Matte","Base":"Charcoal plinth + custom project nameplate","Files":"Supports STL, OBJ, 3MF, PDF"}',
  1899.00, 1599.00, '24 × 16 × 18 cm (base)', 440,
  '["Sandstone Ivory on Charcoal Plinth","All Matte White Presentation"]',
  'High-Detail Matte PLA+', '5-7 business days', 25, 'made_to_order', 'Includes digital slice preview before print',
  1, 0, 0, 1, 0, 0
),
(
  72, 2, 'AAK-MIN-072', 'Astronaut Explorer Moon-Base Desk Figurine', 'astronaut-explorer-moon-base-figurine',
  'Detailed 3D-printed space explorer miniature standing atop a cratered lunar rock plinth.',
  'A crisp matte-ivory astronaut miniature with burnt-orange suit chest badge and bronze-visor helmet—great for STEM study desks, sci-fi shelves, and kids room décor.',
  '{"Height":"15 cm","Finish":"Warm Ivory & Charcoal Visor","Base":"Textured crater plinth","Material":"Matte PLA+"}',
  799.00, 649.00, '11 × 11 × 15 cm', 165,
  '["Warm Ivory & Charcoal","All Silk Silver"]',
  'Matte PLA+', '2-3 business days', 20, 'in_stock', 'Dispatched within 48 hours',
  0, 0, 0, 1, 0, 0
),
(
  73, 2, 'AAK-MIN-073', 'Minimalist Architectural Buddha Meditation Statue', 'minimalist-architectural-buddha-meditation-statue',
  'Serene sandstone-matte meditating Buddha miniature mounted on a bronze lotus & charcoal base.',
  'Designed with gentle architectural contours and a tactile limestone-feel matte finish, bringing quiet calm to reading corners, workspaces, and minimalist entry tables.',
  '{"Height":"18 cm","Finish":"Sandstone Ivory Matte","Base":"Antique bronze lotus & charcoal plinth","Weight":"240 g"}',
  1399.00, 1149.00, '13 × 10 × 18 cm', 240,
  '["Sandstone Ivory & Bronze","Matte Charcoal & Gold"]',
  'Marble-Fill PLA+', '3-4 business days', 15, 'in_stock', 'Cushioned gift packaging',
  0, 1, 0, 1, 0, 0
)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Product Images
INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary) VALUES
(1, '/assets/images/prod-keychain.jpg', 'Personalized Dual-Tone 3D Name Keychains', 1, 1),
(2, '/assets/images/prod-flexi.jpg', 'Articulated Flexi Crystal Dragon in Bronze and Terracotta', 1, 1),
(3, '/assets/images/prod-temple.jpg', 'Miniature Architectural Heritage Temple 3D Print', 1, 1),
(4, '/assets/images/prod-idol.jpg', 'Faceted Matte Bronze Ganesha Idol', 1, 1),
(5, '/assets/images/prod-family.jpg', 'Bespoke Custom Family Figurine Sculpture', 1, 1),
(6, '/assets/images/prod-shadowlamp.jpg', 'Mandala Lattice Ambient Shadow Lamp', 1, 1),
(7, '/assets/images/prod-wallart.jpg', 'Parametric Backlit LED Wall Relief', 1, 1),
(8, '/assets/images/prod-desk.jpg', 'Modular Architectural Desk Organizer Set', 1, 1),
(9, '/assets/images/prod-showpiece.jpg', 'Helix Architectural Sculptural Vase', 1, 1),
(10, '/assets/images/prod-gift.jpg', 'Illuminated Custom Photo Lithophane Frame', 1, 1),
(11, '/assets/images/products/ribbed-planter-pot.jpg', 'Fluted Minimalist Wave Planter Pot', 1, 1),
(12, '/assets/images/products/eternal-rose-dome.jpg', 'Eternal 3D Printed Rose in Illuminated Dome', 1, 1),
(13, '/assets/images/products/zodiac-sign-stand.jpg', 'Architectural Zodiac Sign Relief Stand', 1, 1),
(14, '/assets/images/products/family-fullcolor.png', 'Full-Color 3D Printed Custom Family Miniature', 1, 1),
(14, '/assets/images/products/family-fullcolor-studio.jpg', 'Full-Color 3D Printed Custom Family Miniature Studio View', 2, 0),
(15, '/assets/images/products/bride-groom-miniature.jpg', 'Custom Bride & Groom Wedding Miniature Couple', 1, 1),
(16, '/assets/images/products/lowpoly-dog-figurine.jpg', 'Low-Poly Geometric Pet / Dog Figurine', 1, 1),
(17, '/assets/images/products/wizard-chibi-figurine.jpg', 'Chibi Wizard Collectible Desk Figurine', 1, 1),
(18, '/assets/images/products/mini-sports-car.jpg', 'Precision 3D Scale Sports Car Model', 1, 1),
(19, '/assets/images/products/spotify-photo-plaque.jpg', 'Personalized Spotify-Style Song & Photo Plaque', 1, 1),
(20, '/assets/images/products/heart-name-decor.jpg', 'Custom Heart-Shaped Name Desk Décor', 1, 1),
(21, '/assets/images/products/wedding-name-sign.jpg', 'Bespoke Floral Wreath Wedding Name Sign', 1, 1),
(22, '/assets/images/products/age-milestone-decor.jpg', 'Customized Birthday Age Milestone Décor', 1, 1),
(23, '/assets/images/products/cake-topper-custom.jpg', 'Custom Name 3D Cake Topper', 1, 1),
(24, '/assets/images/products/wedding-return-gift.jpg', 'Mandala Cutout Wedding & Festival Tea-Light Gift Box', 1, 1),
(24, '/assets/images/products/diwali-tealight-box.jpg', 'Festive Diwali Mandala Cutout Gift Lantern', 2, 0),
(25, '/assets/images/products/bal-hanuman-idol.jpg', 'Bal Hanuman Meditating 3D Miniature Idol', 1, 1),
(26, '/assets/images/products/nagnechi-mata-frame.jpg', 'Nagnechi Mata Ji Carved Architectural Relief Frame', 1, 1),
(27, '/assets/images/products/puzzle-couple-keychain.jpg', 'Interlocking Couple Puzzle Keychain Set', 1, 1),
(28, '/assets/images/products/bestfriends-heart-keychain.jpg', 'Best Friends Split-Heart Keychain Duo', 1, 1),
(29, '/assets/images/products/pet-tag-figurine.jpg', 'Custom Pet Bone Name Tag & Mini Statue Combo', 1, 1),
(30, '/assets/images/products/moon-lamp-stand.jpg', '3D Printed Textured Moon Lamp with Wooden Stand', 1, 1),
(31, '/assets/images/products/round-lithophane-lamp.jpg', 'Circular Couple Photo Lithophane Night Lamp', 1, 1),
(32, '/assets/images/products/geometric-desk-organizer.jpg', 'Faceted Geometric Multi-Compartment Desk Organizer', 1, 1),
(33, '/assets/images/products/business-card-holder.jpg', 'Architectural Custom Business Card Holder', 1, 1),
(34, '/assets/images/products/executive-desk-caddy.jpg', 'Executive Tiered Pen & Phone Studio Caddy', 1, 1),
(35, '/assets/images/products/book-storage-box.jpg', 'Hollow Book Secret Storage Box (5mm Thick Walls)', 1, 1),
(36, '/assets/images/products/board-game-3d-set.jpg', '3D Printed Tic-Tac-Toe & Snakes & Ladders Travel Set', 1, 1),
(37, '/assets/images/products/interlocking-puzzle-cube.jpg', 'Interlocking Mechanical Puzzle Cube', 1, 1),
(37, '/assets/images/products/pastel-pop-fidget.jpg', 'Pastel Flower Pop Fidget Spinner', 2, 0),
(38, '/assets/images/products/lion-wall-relief.jpg', 'Half-Geometric Split Lion 3D Wall Relief', 1, 1),
(39, '/assets/images/products/butterfly-wall-art.jpg', '3D Framed Floral Filigree Butterfly Wall Art', 1, 1),
(39, '/assets/images/products/butterfly-wall-specs.jpg', '3D Framed Butterfly Wall Art Multi-Angle Dimensions', 2, 0),
(40, '/assets/images/products/seven-horses-relief.jpg', 'Royal Seven Horses Architectural 3D Relief Frame', 1, 1),
(41, '/assets/images/products/horse-line-art.jpg', 'Minimalist Framed Galloping Horse Line Wall Art', 1, 1),
(42, '/assets/images/products/stag-geometric-wallart.jpg', 'Geometric Stag Framed Wall Silhouette', 1, 1),
(43, '/assets/images/products/family-circle-wall-sign.jpg', 'Custom Circular Family Wall Name Sign', 1, 1),
(44, '/assets/images/products/corporate-logo-stand.jpg', 'Custom Branded Corporate Logo Desk Stand', 1, 1),
(45, '/assets/images/products/custom-award-trophy.jpg', 'Bespoke Excellence Award & Recognition Trophy', 1, 1),
(46, '/assets/images/products/table-number-stand.jpg', 'Customized Wedding Table Number Stand', 1, 1),
(46, '/assets/images/products/sangeet-prop-sign.jpg', 'Team Bride Sangeet Prop Sign', 2, 0),
(47, '/assets/images/products/vase-origami.jpg', 'Origami Folded Ceramic-Matte Flower Vase', 1, 1),
(48, '/assets/images/products/vase-amphora.jpg', 'Fluted Amphora Tall Flower Vase', 1, 1),
(49, '/assets/images/products/vase-arch.jpg', 'Nordic Ribbed Arch Double-Loop Flower Vase', 1, 1),
(50, '/assets/images/products/vase-voronoi.jpg', 'Voronoi Lattice Modern Flower Vase', 1, 1),
(51, '/assets/images/products/rel-adiyogi.jpg', 'Meditating Adiyogi Shiva Bust Idol', 1, 1),
(52, '/assets/images/products/rel-om-lotus.jpg', 'Om & Lotus Backlit Mandir Diya Stand', 1, 1),
(53, '/assets/images/products/rel-trishul.jpg', 'Antique Bronze Trishul & Damaru Desk Sculpture', 1, 1),
(54, '/assets/images/products/rel-bansuri.jpg', 'Carved Peacock Feather Flute Krishna Stand', 1, 1),
(55, '/assets/images/products/key-numplate.jpg', 'Custom Car & Bike Number Plate Keychain', 1, 1),
(56, '/assets/images/products/key-gear.jpg', 'Rotating Planetary Gear Fidget Keychain', 1, 1),
(57, '/assets/images/products/key-luggage.jpg', 'Personalized Luggage & Backpack Monogram Tag', 1, 1),
(58, '/assets/images/products/lamp-origami.jpg', 'Origami Faceted Pleated Table Lamp', 1, 1),
(59, '/assets/images/products/lamp-spiral.jpg', 'Spiral Ribbon Warm Bedside Lamp', 1, 1),
(60, '/assets/images/products/lamp-honeycomb.jpg', 'Hexagonal Honeycomb Ambient Tea-Light Lantern', 1, 1),
(61, '/assets/images/products/lamp-crescent.jpg', 'Floating Crescent Moon & Star Night Lamp', 1, 1),
(62, '/assets/images/products/desk-headphone.jpg', 'Minimalist Headphone & Watch Studio Stand', 1, 1),
(63, '/assets/images/products/desk-pentray.jpg', 'Weighted Architectural Pen & Stylus Rest Tray', 1, 1),
(64, '/assets/images/products/desk-cableclips.jpg', 'Magnetic Cable Anchor & Desk Clip Set', 1, 1),
(65, '/assets/images/products/fnc-selfwatering.jpg', 'Self-Watering Geometric Kitchen Herb Planter', 1, 1),
(66, '/assets/images/products/fnc-pegboard.jpg', 'Modular Honeycomb Wall Pegboard & Hook Kit', 1, 1),
(67, '/assets/images/products/fnc-tabletstand.jpg', 'Ergonomic Multi-Angle Foldable Tablet & Phone Stand', 1, 1),
(68, '/assets/images/products/wall-mandala.jpg', 'Layered Mandala Sacred Geometry Wall Medallion', 1, 1),
(69, '/assets/images/products/cst-housenum.jpg', 'Custom House Number & Door Nameplate', 1, 1),
(70, '/assets/images/products/cst-qrstand.jpg', 'Custom QR Code Payment & Wi-Fi Counter Stand', 1, 1),
(71, '/assets/images/products/cst-archplaque.jpg', 'Bespoke Architecture Scale Model Base & Plaque', 1, 1),
(72, '/assets/images/products/min-astronaut.jpg', 'Astronaut Explorer Moon-Base Desk Figurine', 1, 1),
(73, '/assets/images/products/min-buddha.jpg', 'Minimalist Architectural Buddha Meditation Statue', 1, 1);

-- Tags
INSERT INTO product_tags (id, name, slug) VALUES
(1, 'Personalized', 'personalized'),
(2, 'Gift Ready', 'gift-ready'),
(3, 'Home Décor', 'home-decor'),
(4, 'Made in India', 'made-in-india'),
(5, 'Custom Upload', 'custom-upload'),
(6, 'LED Lighting', 'led-lighting')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT IGNORE INTO product_tag_map (product_id, tag_id) VALUES
(1, 1), (1, 2), (1, 4),
(2, 2), (2, 4),
(3, 3), (3, 4),
(4, 3), (4, 4),
(5, 1), (5, 2), (5, 5),
(6, 3), (6, 6),
(7, 3), (7, 6),
(8, 1), (8, 4),
(9, 3), (9, 4),
(10, 1), (10, 2), (10, 5), (10, 6);

-- Related Products
INSERT IGNORE INTO product_relations (product_id, related_product_id) VALUES
(1, 8), (1, 10), (1, 2),
(2, 1), (2, 8), (2, 9),
(3, 4), (3, 6), (3, 9),
(4, 3), (4, 6), (4, 9),
(5, 10), (5, 1), (5, 3),
(6, 7), (6, 9), (6, 10),
(7, 6), (7, 9), (7, 8),
(8, 1), (8, 9), (8, 6),
(9, 6), (9, 7), (9, 3),
(10, 5), (10, 1), (10, 6);

-- Dynamic Customization Fields covering all 9 field types
INSERT INTO product_customization_fields
(product_id, field_key, label, field_type, is_required, placeholder, help_text, options_json, base_price_delta, max_length, sort_order)
VALUES
-- Product 1: Keychain (text, color, select, textarea)
(1, 'custom_name', 'Name to Print', 'text', 1, 'e.g. AARAV', 'Maximum 12 characters for crisp legibility.', NULL, 0.00, 12, 1),
(1, 'colorway', 'Color Combination', 'color', 1, NULL, 'Pick primary letter & base contrast colorway.', '[{"label":"Burnt Orange & Charcoal","value":"burnt-orange-charcoal","hex":"#C85A32","price_delta":0},{"label":"Ivory & Bronze","value":"ivory-bronze","hex":"#8C6239","price_delta":0},{"label":"Deep Charcoal & Sand","value":"charcoal-sand","hex":"#1C1917","price_delta":0},{"label":"Gold Silk Edition","value":"gold-silk","hex":"#C99D6B","price_delta":40}]', 0.00, NULL, 2),
(1, 'font_style', 'Typography Style', 'select', 1, NULL, 'Choose your lettering character.', '[{"label":"Modern Sans (Bold)","value":"modern-sans","price_delta":0},{"label":"Studio Serif","value":"studio-serif","price_delta":0},{"label":"Devanagari / Custom Script","value":"script","price_delta":50}]', 0.00, NULL, 3),
(1, 'gift_note', 'Short Gift Note (Optional)', 'textarea', 0, 'Printed on an accompanying kraft card...', 'Included free inside your package.', NULL, 0.00, 160, 4),

-- Product 2: Flexi Dragon (color, size)
(2, 'dragon_color', 'Silk Filament Color', 'color', 1, NULL, 'Dual-tone silk filament finish.', '[{"label":"Silk Bronze & Terracotta","value":"bronze-terracotta","hex":"#8C6239","price_delta":0},{"label":"Obsidian & Copper","value":"obsidian-copper","hex":"#292524","price_delta":0},{"label":"Warm Ivory & Gold","value":"ivory-gold","hex":"#E5D8C5","price_delta":0}]', 0.00, NULL, 1),
(2, 'dragon_size', 'Dragon Length', 'size', 1, NULL, 'Select overall articulated length.', '[{"label":"Standard (22 cm)","value":"22cm","price_delta":0},{"label":"Collector (32 cm)","value":"32cm","price_delta":250}]', 0.00, NULL, 2),

-- Product 3: Temple (size, radio, text)
(3, 'temple_scale', 'Temple Scale', 'size', 1, NULL, 'Choose display footprint.', '[{"label":"Standard (16 × 16 × 22 cm)","value":"standard","price_delta":0},{"label":"Grand Mandir Edition (24 × 24 × 32 cm)","value":"grand","price_delta":950}]', 0.00, NULL, 1),
(3, 'temple_finish', 'Surface Finishing', 'radio', 1, NULL, 'Hand-applied bronze patina adds aged temple depth.', '[{"label":"Natural Sandstone PLA","value":"natural-sandstone","price_delta":0},{"label":"Hand-Patina Antique Bronze","value":"hand-patina-bronze","price_delta":350}]', 0.00, NULL, 2),
(3, 'plinth_engraving', 'Base Plinth Engraving (Optional)', 'text', 0, 'e.g. Om Shanti / Family Name', 'Embossed cleanly along the front step.', NULL, 120.00, 28, 3),

-- Product 5: Family Figurine (radio, image_upload, color, text, textarea)
(5, 'figure_count', 'Number of People / Pets', 'radio', 1, NULL, 'Select total sculpted figures on the base.', '[{"label":"2 Figures (Couple)","value":"2-figures","price_delta":0},{"label":"3 Figures (Small Family)","value":"3-figures","price_delta":450},{"label":"4 Figures (Family / Pet)","value":"4-figures","price_delta":850}]', 0.00, NULL, 1),
(5, 'reference_photo', 'Upload Family Reference Photo', 'image_upload', 1, NULL, 'Clear front-facing photo (JPG/PNG/WebP, max 10MB).', NULL, 0.00, NULL, 2),
(5, 'figurine_palette', 'Sculpture Palette', 'color', 1, NULL, 'Tone for figurines and plinth.', '[{"label":"Ivory & Terracotta","value":"ivory-terracotta","hex":"#C85A32","price_delta":0},{"label":"Warm Bronze & Cream","value":"bronze-cream","hex":"#8C6239","price_delta":0},{"label":"Monochrome Charcoal","value":"charcoal","hex":"#26221F","price_delta":0}]', 0.00, NULL, 3),
(5, 'base_title', 'Base Nameplate Text', 'text', 0, 'e.g. The Mehta Family • Est. 2021', 'Raised lettering on the front walnut-toned plinth.', NULL, 0.00, 34, 4),
(5, 'special_notes', 'Pose or Outfit Instructions', 'textarea', 0, 'Share details about attire, height order, or occasion...', NULL, NULL, 0.00, 400, 5),

-- Product 6: Shadow Lamp (size, radio, color, text)
(6, 'lamp_size', 'Lamp Height', 'size', 1, NULL, 'Choose tabletop or bedside proportion.', '[{"label":"Compact 20 cm","value":"20cm","price_delta":0},{"label":"Studio Tall 28 cm","value":"28cm","price_delta":400}]', 0.00, NULL, 1),
(6, 'lighting_kit', 'Lighting Module', 'radio', 1, NULL, 'All kits include Indian plug & switch.', '[{"label":"Warm White 2700K LED","value":"warm-2700k","price_delta":0},{"label":"Dimmable Warm + RGB Remote LED","value":"rgb-remote","price_delta":250}]', 0.00, NULL, 2),
(6, 'shade_color', 'Shade Color', 'color', 1, NULL, 'Warm ivory maximizes shadow projection contrast.', '[{"label":"Warm Ivory","value":"warm-ivory","hex":"#F5EFE6","price_delta":0},{"label":"Burnt Terracotta","value":"burnt-terracotta","hex":"#C85A32","price_delta":0},{"label":"Matte Charcoal","value":"matte-charcoal","hex":"#1C1917","price_delta":0}]', 0.00, NULL, 3),
(6, 'lamp_monogram', 'Base Engraving Text (Optional)', 'text', 0, 'e.g. A & R', 'Discreet monogram on the lamp collar.', NULL, 99.00, 18, 4),

-- Product 7: LED Wall Art (size, color, select)
(7, 'panel_diameter', 'Panel Diameter', 'size', 1, NULL, 'Larger panels include reinforced hanging brackets.', '[{"label":"36 cm Standard","value":"36cm","price_delta":0},{"label":"48 cm Statement","value":"48cm","price_delta":1100}]', 0.00, NULL, 1),
(7, 'panel_finish', 'Relief Colorway', 'color', 1, NULL, NULL, '[{"label":"Charcoal & Bronze","value":"charcoal-bronze","hex":"#26221F","price_delta":0},{"label":"Ivory & Terracotta","value":"ivory-terracotta","hex":"#E8DFD3","price_delta":0}]', 0.00, NULL, 2),
(7, 'led_halo', 'Backlight Temperature', 'select', 1, NULL, NULL, '[{"label":"Warm Amber Halo (3000K)","value":"warm-amber","price_delta":0},{"label":"Neutral Architectural White (4000K)","value":"neutral-white","price_delta":0},{"label":"Smart Wi-Fi Dimmer LED","value":"smart-dimmer","price_delta":450}]', 0.00, NULL, 3),

-- Product 8: Desk Organizer (multiselect, color, text)
(8, 'desk_modules', 'Included Add-On Modules', 'multiselect', 0, NULL, 'Enhance your base organizer set with extra magnetic trays.', '[{"label":"Extra Watch / Ring Cradle","value":"watch-cradle","price_delta":180},{"label":"Dual SD & USB Dock","value":"sd-usb-dock","price_delta":150},{"label":"Business Card Stand","value":"card-stand","price_delta":120}]', 0.00, NULL, 1),
(8, 'desk_color', 'Colorway', 'color', 1, NULL, NULL, '[{"label":"Terracotta & Sand","value":"terracotta-sand","hex":"#C85A32","price_delta":0},{"label":"Charcoal & Bronze","value":"charcoal-bronze","hex":"#26221F","price_delta":0},{"label":"All Ivory","value":"all-ivory","hex":"#EAE0D1","price_delta":0}]', 0.00, NULL, 2),
(8, 'desk_monogram', 'Tray Monogram (Optional)', 'text', 0, 'e.g. R. SHARMA', 'Printed cleanly into the front tray lip.', NULL, 80.00, 20, 3),

-- Product 10: Lithophane Frame (image_upload, size, color, text, file_upload)
(10, 'litho_photo', 'Upload Your Photograph', 'image_upload', 1, NULL, 'High-contrast bright photos give the sharpest 3D lithophane depth.', NULL, 0.00, NULL, 1),
(10, 'litho_size', 'Frame Size', 'size', 1, NULL, NULL, '[{"label":"15 × 15 cm Classic","value":"15x15","price_delta":0},{"label":"20 × 20 cm Gallery","value":"20x20","price_delta":450}]', 0.00, NULL, 2),
(10, 'stand_color', 'Stand Finish', 'color', 1, NULL, NULL, '[{"label":"Matte Bronze","value":"bronze","hex":"#8C6239","price_delta":0},{"label":"Deep Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0},{"label":"Warm Ivory","value":"ivory","hex":"#EDE4D5","price_delta":0}]', 0.00, NULL, 3),
(10, 'litho_dedication', 'Stand Engraving Text (Optional)', 'text', 0, 'e.g. Forever & Always', NULL, NULL, 50.00, 30, 4),
(10, 'litho_ref_file', 'Optional Vector / CAD Overlay', 'file_upload', 0, NULL, 'Optional SVG, PDF, STL, or 3MF border file.', NULL, 0.00, NULL, 5),

-- Expanded catalog customization fields
(11, 'planter_size', 'Planter Size', 'size', 1, NULL, NULL, '[{"label":"Standard 12 cm","value":"12cm","price_delta":0},{"label":"Large 16 cm","value":"16cm","price_delta":220}]', 0.00, NULL, 1),
(11, 'planter_color', 'Matte Finish', 'color', 1, NULL, NULL, '[{"label":"Warm Ivory","value":"warm-ivory","hex":"#F5EFE6","price_delta":0},{"label":"Terracotta","value":"terracotta","hex":"#C85A32","price_delta":0},{"label":"Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0}]', 0.00, NULL, 2),

(12, 'dome_note', 'Plinth Dedication Tag (Optional)', 'text', 0, 'e.g. Forever Yours', 'Brass-look tag placed on the walnut plinth.', NULL, 75.00, 28, 1),

(13, 'zodiac_sign', 'Select Zodiac Sign', 'select', 1, NULL, NULL, '[{"label":"Aries","value":"aries","price_delta":0},{"label":"Taurus","value":"taurus","price_delta":0},{"label":"Gemini","value":"gemini","price_delta":0},{"label":"Cancer","value":"cancer","price_delta":0},{"label":"Leo","value":"leo","price_delta":0},{"label":"Virgo","value":"virgo","price_delta":0},{"label":"Libra","value":"libra","price_delta":0},{"label":"Scorpio","value":"scorpio","price_delta":0},{"label":"Sagittarius","value":"sagittarius","price_delta":0},{"label":"Capricorn","value":"capricorn","price_delta":0},{"label":"Aquarius","value":"aquarius","price_delta":0},{"label":"Pisces","value":"pisces","price_delta":0}]', 0.00, NULL, 1),
(13, 'zodiac_finish', 'Finish Colorway', 'color', 1, NULL, NULL, '[{"label":"Antique Bronze","value":"bronze","hex":"#8C6239","price_delta":0},{"label":"Matte Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0}]', 0.00, NULL, 2),

(14, 'family_photo', 'Upload Family Reference Photograph', 'image_upload', 1, NULL, 'Front-facing full-length or clear portrait photo.', NULL, 0.00, NULL, 1),
(14, 'member_count', 'Number of Family Members', 'radio', 1, NULL, NULL, '[{"label":"2-3 Members","value":"2-3","price_delta":0},{"label":"4-5 Members","value":"4-5","price_delta":900},{"label":"6+ Members","value":"6-plus","price_delta":1600}]', 0.00, NULL, 2),
(14, 'family_plinth_text', 'Base Nameplate Engraving', 'text', 0, 'e.g. The Patel Family', NULL, NULL, 0.00, 32, 3),

(15, 'couple_photo', 'Upload Couple Photograph', 'image_upload', 1, NULL, 'Clear photo showing outfits and faces.', NULL, 0.00, NULL, 1),
(15, 'couple_names', 'Plinth Engraving Names', 'text', 1, 'e.g. Rahul & Ananya', NULL, NULL, 0.00, 32, 2),

(19, 'spotify_photo', 'Upload Portrait / Memory Photo', 'image_upload', 1, NULL, NULL, NULL, 0.00, NULL, 1),
(19, 'song_title', 'Song Title', 'text', 1, 'e.g. Perfect', NULL, NULL, 0.00, 32, 2),
(19, 'artist_name', 'Artist Name', 'text', 1, 'e.g. Ed Sheeran', NULL, NULL, 0.00, 32, 3),

(20, 'heart_name', 'Name to Print', 'text', 1, 'e.g. Ananya', NULL, NULL, 0.00, 14, 1),
(20, 'heart_color', 'Heart Colorway', 'color', 1, NULL, NULL, '[{"label":"Crimson & Gold","value":"crimson-gold","hex":"#B91C1C","price_delta":0},{"label":"Blush & Ivory","value":"blush-ivory","hex":"#E5989B","price_delta":0},{"label":"Burnt Orange & Charcoal","value":"orange-charcoal","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 2),

(21, 'couple_names_sign', 'Couple Names', 'text', 1, 'e.g. Rahul & Ananya', NULL, NULL, 0.00, 30, 1),
(21, 'wreath_finish', 'Finish', 'color', 1, NULL, NULL, '[{"label":"Silk Gold","value":"silk-gold","hex":"#C99D6B","price_delta":0},{"label":"Warm Ivory","value":"ivory","hex":"#F5EFE6","price_delta":0},{"label":"Matte Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0}]', 0.00, NULL, 2),

(22, 'milestone_num', 'Age Number', 'text', 1, 'e.g. 21', NULL, NULL, 0.00, 3, 1),
(22, 'milestone_name', 'Overlay Name', 'text', 1, 'e.g. Aditya', NULL, NULL, 0.00, 16, 2),

(23, 'topper_text', 'Cake Topper Text', 'text', 1, 'e.g. Happy Birthday Riya', NULL, NULL, 0.00, 28, 1),
(23, 'topper_color', 'Finish Color', 'color', 1, NULL, NULL, '[{"label":"Matte Black","value":"black","hex":"#1C1917","price_delta":0},{"label":"Silk Gold","value":"gold","hex":"#C99D6B","price_delta":30},{"label":"Burnt Terracotta","value":"terracotta","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 2),

(24, 'gift_tag_text', 'Custom Tag Message', 'text', 1, 'e.g. Happy Diwali / Thank You', NULL, NULL, 0.00, 28, 1),

(26, 'nagnechi_size', 'Frame Size', 'size', 1, NULL, NULL, '[{"label":"Classic 24 × 32 cm","value":"classic","price_delta":0},{"label":"Grand Mandir 32 × 42 cm","value":"grand","price_delta":850}]', 0.00, NULL, 1),

(27, 'puzzle_name_1', 'Piece 1 Name', 'text', 1, 'e.g. Amit', NULL, NULL, 0.00, 12, 1),
(27, 'puzzle_name_2', 'Piece 2 Name', 'text', 1, 'e.g. Neha', NULL, NULL, 0.00, 12, 2),

(28, 'bff_text_left', 'Left Heart Name / Text', 'text', 1, 'e.g. Best', NULL, NULL, 0.00, 12, 1),
(28, 'bff_text_right', 'Right Heart Name / Text', 'text', 1, 'e.g. Friends', NULL, NULL, 0.00, 12, 2),

(29, 'pet_name', 'Pet Name on Bone Tag', 'text', 1, 'e.g. Bruno', NULL, NULL, 0.00, 14, 1),
(29, 'pet_phone', 'Owner Phone on Tag Back (Optional)', 'text', 0, 'e.g. 9876543210', NULL, NULL, 0.00, 15, 2),

(30, 'moon_size', 'Moon Diameter', 'size', 1, NULL, NULL, '[{"label":"15 cm Bedside","value":"15cm","price_delta":0},{"label":"18 cm Statement","value":"18cm","price_delta":350}]', 0.00, NULL, 1),
(30, 'moon_led', 'Lighting Option', 'radio', 1, NULL, NULL, '[{"label":"Warm Amber Touch LED","value":"warm-touch","price_delta":0},{"label":"16-Color Remote + Warm LED","value":"rgb-remote","price_delta":200}]', 0.00, NULL, 2),

(31, 'round_litho_photo', 'Upload Couple / Family Photo', 'image_upload', 1, NULL, NULL, NULL, 0.00, NULL, 1),
(31, 'round_litho_note', 'Stand Engraving (Optional)', 'text', 0, 'e.g. Forever Together', NULL, NULL, 60.00, 26, 2),

(35, 'book_spine_title', 'Spine Title (Optional)', 'text', 0, 'e.g. CLASSICS VOL. I', NULL, NULL, 90.00, 24, 1),
(35, 'book_color', 'Cover Colorway', 'color', 1, NULL, NULL, '[{"label":"Obsidian & Bronze","value":"obsidian-bronze","hex":"#1C1917","price_delta":0},{"label":"Classic Ivory","value":"ivory","hex":"#EAE0D1","price_delta":0},{"label":"Burnt Terracotta","value":"terracotta","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 2),

(38, 'lion_size', 'Wall Panel Size', 'size', 1, NULL, NULL, '[{"label":"Standard 28 × 42 cm","value":"standard","price_delta":0},{"label":"Gallery 38 × 56 cm","value":"gallery","price_delta":1100}]', 0.00, NULL, 1),
(38, 'lion_finish', 'Relief Colorway', 'color', 1, NULL, NULL, '[{"label":"Warm Sandstone Clay","value":"sandstone","hex":"#C9A882","price_delta":0},{"label":"Matte Charcoal","value":"charcoal","hex":"#26221F","price_delta":0},{"label":"Antique Bronze","value":"bronze","hex":"#8C6239","price_delta":150}]', 0.00, NULL, 2),

(39, 'butterfly_finish', 'Frame & Filigree Colorway', 'color', 1, NULL, NULL, '[{"label":"Matte Black & Antique Gold","value":"black-gold","hex":"#26221F","price_delta":0},{"label":"Warm Ivory & Bronze","value":"ivory-bronze","hex":"#E5D8C5","price_delta":0}]', 0.00, NULL, 1),

(40, 'horses_size', 'Relief Frame Dimensions', 'size', 1, NULL, NULL, '[{"label":"Standard 42 × 32 cm","value":"standard","price_delta":0},{"label":"Grand Living Room 56 × 42 cm","value":"grand","price_delta":1400}]', 0.00, NULL, 1),

(43, 'family_sign_text', 'Family Name / Text', 'text', 1, 'e.g. The Sharma Family', NULL, NULL, 0.00, 28, 1),
(43, 'family_sign_color', 'Sign Color', 'color', 1, NULL, NULL, '[{"label":"Matte Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0},{"label":"Antique Bronze","value":"bronze","hex":"#8C6239","price_delta":0},{"label":"Burnt Terracotta","value":"terracotta","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 2),

(44, 'corp_brand_name', 'Company / Studio Name', 'text', 1, 'e.g. KONSTRUKT', NULL, NULL, 0.00, 28, 1),
(44, 'corp_tagline', 'Tagline (Optional)', 'text', 0, 'e.g. DESIGN | BUILD', NULL, NULL, 0.00, 36, 2),
(44, 'corp_logo_file', 'Upload Brand Logo (SVG/PNG/PDF)', 'file_upload', 0, NULL, 'Vector SVG or high-res PNG recommended.', NULL, 0.00, NULL, 3),

(45, 'award_title', 'Award Title', 'text', 1, 'e.g. Excellence In Leadership', NULL, NULL, 0.00, 34, 1),
(45, 'award_recipient', 'Recipient / Year Text', 'text', 1, 'e.g. Aarav Patel • 2026', NULL, NULL, 0.00, 32, 2),

(46, 'event_prop_type', 'Prop Style', 'radio', 1, NULL, NULL, '[{"label":"Table Number Stand","value":"table-number","price_delta":0},{"label":"Sangeet / Mehendi Prop","value":"sangeet-prop","price_delta":0}]', 0.00, NULL, 1),
(46, 'event_prop_text', 'Custom Text / Table Number', 'text', 1, 'e.g. Table 05 or Team Bride', NULL, NULL, 0.00, 24, 2),

-- Customization fields for products 47-71
(47, 'vase_height_origami', 'Vase Height', 'size', 1, NULL, NULL, '[{"label":"Standard 22 cm","value":"22cm","price_delta":0},{"label":"Tall 28 cm","value":"28cm","price_delta":350}]', 0.00, NULL, 1),
(47, 'vase_color_origami', 'Matte Colorway', 'color', 1, NULL, NULL, '[{"label":"Warm Ivory","value":"ivory","hex":"#FAF7F2","price_delta":0},{"label":"Sandstone Beige","value":"sandstone","hex":"#D8CBB8","price_delta":0},{"label":"Matte Charcoal","value":"charcoal","hex":"#1C1917","price_delta":0}]', 0.00, NULL, 2),

(48, 'amphora_height', 'Amphora Height', 'size', 1, NULL, NULL, '[{"label":"26 cm Classic","value":"26cm","price_delta":0},{"label":"32 cm Floor Console","value":"32cm","price_delta":450}]', 0.00, NULL, 1),
(48, 'amphora_color', 'Surface Colorway', 'color', 1, NULL, NULL, '[{"label":"Burnt Terracotta","value":"terracotta","hex":"#C85A32","price_delta":0},{"label":"Warm Ivory","value":"ivory","hex":"#FAF7F2","price_delta":0},{"label":"Antique Bronze","value":"bronze","hex":"#8C6239","price_delta":120}]', 0.00, NULL, 2),

(49, 'arch_vase_color', 'Dual-Arch Palette', 'color', 1, NULL, NULL, '[{"label":"Ivory & Bronze","value":"ivory-bronze","hex":"#8C6239","price_delta":0},{"label":"Terracotta & Sand","value":"terracotta-sand","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 1),

(50, 'voronoi_vase_color', 'Cage & Inner Insert Palette', 'color', 1, NULL, NULL, '[{"label":"Ivory Cage + Terracotta Insert","value":"ivory-terracotta","hex":"#C85A32","price_delta":0},{"label":"Charcoal Cage + Bronze Insert","value":"charcoal-bronze","hex":"#26221F","price_delta":0}]', 0.00, NULL, 1),

(55, 'plate_number', 'Vehicle Registration Number', 'text', 1, 'e.g. GJ 01 AA 0001', 'Printed cleanly in raised contrast lettering.', NULL, 0.00, 14, 1),
(55, 'plate_theme', 'Plate Finish', 'color', 1, NULL, NULL, '[{"label":"Classic White & Black","value":"white-black","hex":"#FAF7F2","price_delta":0},{"label":"Charcoal & Burnt Orange","value":"charcoal-orange","hex":"#C85A32","price_delta":0}]', 0.00, NULL, 2),

(57, 'luggage_initials', 'Monogram Initials (1-3 Letters)', 'text', 1, 'e.g. AS', NULL, NULL, 0.00, 3, 1),
(57, 'luggage_name', 'Full Name / Phone Line', 'text', 0, 'e.g. Aarav • +91 98765...', NULL, NULL, 0.00, 28, 2),

(58, 'origami_lamp_kit', 'Bulb Option', 'radio', 1, NULL, NULL, '[{"label":"Warm 2700K LED","value":"warm-2700k","price_delta":0},{"label":"Smart Dimmer LED","value":"smart-dimmer","price_delta":250}]', 0.00, NULL, 1),

(62, 'headphone_monogram', 'Base Monogram (Optional)', 'text', 0, 'e.g. STUDIO', NULL, NULL, 80.00, 18, 1),

(68, 'mandala_wall_size', 'Medallion Diameter', 'size', 1, NULL, NULL, '[{"label":"34 cm Standard","value":"34cm","price_delta":0},{"label":"46 cm Feature Wall","value":"46cm","price_delta":750}]', 0.00, NULL, 1),

(69, 'house_num_text', 'House / Flat Number', 'text', 1, 'e.g. B-42', NULL, NULL, 0.00, 12, 1),
(69, 'house_family_name', 'Family / Residence Name', 'text', 1, 'e.g. THE DESAI RESIDENCE', NULL, NULL, 0.00, 30, 2),
(69, 'house_plate_color', 'Plaque Colorway', 'color', 1, NULL, NULL, '[{"label":"Charcoal, Bronze & Terracotta","value":"charcoal-terracotta","hex":"#C85A32","price_delta":0},{"label":"Warm Ivory & Charcoal","value":"ivory-charcoal","hex":"#EAE0D1","price_delta":0}]', 0.00, NULL, 3),

(70, 'qr_stand_title', 'Counter Stand Title', 'text', 1, 'e.g. SCAN TO PAY / WI-FI', NULL, NULL, 0.00, 24, 1),
(70, 'qr_image_file', 'Upload Your QR Code Image (PNG/JPG/SVG)', 'file_upload', 1, NULL, 'Upload UPI QR, Instagram QR, or Menu QR.', NULL, 0.00, NULL, 2),

(71, 'arch_project_title', 'Project / Plaque Title', 'text', 1, 'e.g. SKYLINE PAVILION 1:200', NULL, NULL, 0.00, 36, 1),
(71, 'arch_cad_file', 'Upload CAD / STL / 3MF Model', 'file_upload', 1, NULL, 'Attach STL, OBJ, 3MF, or PDF architectural drawings.', NULL, 0.00, NULL, 2);

-- Coupons
INSERT INTO coupons (code, description, discount_type, discount_value, min_order_inr, max_discount_inr, usage_limit, is_active) VALUES
('WELCOME10', 'Welcome 10% off (up to ₹300) on orders ₹499+', 'percent', 10.00, 499.00, 300.00, 500, 1),
('AAKAARAM150', 'Flat ₹150 off on orders ₹1,499+', 'fixed', 150.00, 1499.00, 150.00, 250, 1)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Homepage & Promo Banners
INSERT INTO banners (id, slot, title, subtitle, description, image_url, cta_primary_text, cta_primary_link, cta_secondary_text, cta_secondary_link, is_active, sort_order) VALUES
(1, 'hero', 'Designed Digitally. Crafted in 3D.', 'Aakaaram Studio • Turning Imagination Into Reality', 'Discover unique 3D-printed creations, personalized gifts, artistic miniatures and innovative products made just for you.', '/assets/images/hero-showcase.jpg', 'Explore Collection', '/shop', 'Create Something Custom', '/custom-request', 1, 1),
(2, 'custom_promo', 'Your Idea. Our Creation.', 'Made Just for You', 'Have something special in mind? We turn your ideas, names, photographs and concepts into personalized 3D-printed products.', '/assets/images/custom-banner.jpg', 'Customize Your Product', '/custom-request', NULL, NULL, 1, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- Site Settings
INSERT INTO site_settings (setting_key, setting_value_json) VALUES
('general', '{"brand_name":"Aakaaram Studio","tagline":"Turning Imagination Into Reality.","email":"aakaaramstudio@gmail.com","phone":"+91 91069 92275","whatsapp":"919106992275","instagram_handle":"@aakaaram_studio","instagram_url":"https://www.instagram.com/aakaaram_studio/","location":"Ahmedabad, Gujarat, India","currency":"INR","currency_symbol":"₹","country":"India"}'),
('shipping', '{"flat_rate_inr":79,"free_shipping_threshold_inr":999,"cod_fee_inr":0,"estimated_domestic_days":"4-7 business days across India","note":"Made-to-order and customized pieces include 2-5 days of precision 3D printing before dispatch."}'),
('tax', '{"gst_enabled":true,"gst_rate_percent":18,"prices_include_gst":true,"gstin":""}'),
('payment', '{"razorpay_enabled":false,"razorpay_mode":"test","cod_enabled":true,"manual_upi_enabled":false,"manual_upi_id":"aakaaramstudio@okaxis","manual_upi_name":"Aakaaram Studio","manual_upi_qr_url":"","order_request_enabled":true,"future_payment_note":"Online payment gateway (Razorpay UPI / Cards / Netbanking) can be enabled anytime from Admin Settings."}'),
('seo', '{"site_title":"Aakaaram Studio | Premium 3D Printing & Personalized Products India","meta_description":"Aakaaram Studio transforms digital designs into precision 3D-printed home décor, personalized gifts, miniatures, shadow lamps, and custom 3D prints in Ahmedabad, India.","google_analytics_id":"","google_search_console_token":""}'),
('instagram_gallery', '[{"image_url":"/assets/images/products/lion-wall-relief.jpg","caption":"Half-geometric split lion 3D wall relief","link":"https://www.instagram.com/aakaaram_studio/"},{"image_url":"/assets/images/products/butterfly-wall-art.jpg","caption":"3D framed floral filigree butterfly wall art","link":"https://www.instagram.com/aakaaram_studio/"},{"image_url":"/assets/images/products/bal-hanuman-idol.jpg","caption":"Bal Hanuman meditating 3D miniature idol","link":"https://www.instagram.com/aakaaram_studio/"},{"image_url":"/assets/images/products/moon-lamp-stand.jpg","caption":"3D printed textured moon lamp on walnut stand","link":"https://www.instagram.com/aakaaram_studio/"},{"image_url":"/assets/images/products/wedding-name-sign.jpg","caption":"Bespoke floral wreath wedding name sign","link":"https://www.instagram.com/aakaaram_studio/"},{"image_url":"/assets/images/products/eternal-rose-dome.jpg","caption":"Eternal 3D printed rose in warm illuminated dome","link":"https://www.instagram.com/aakaaram_studio/"}]')
ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json);
