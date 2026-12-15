/* /site/packs.js · Live Call Site Builder industry packs + shared helpers (Dec 15 2026).
   Read by /site/<slug> (noindex) and the /command-board/#live-builder tab. No prices, no agency name. */
(function (root) {
  "use strict";
  var M = "/site/media/";
  var R = "/proposal/roger/media/";
  var PACKS = {
    turf: {
      label: "Turf, Putting Greens & Pavers",
      words: ["turf", "putting", "green", "paver", "hardscape", "landscap", "lawn", "backyard", "artificial grass"],
      parts: [["Turf & Greens", "turfandgreens"], ["Greens & Stone", "greensandstone"], ["Turf & Pavers", "turfandpavers"], ["Turf & Hardscape", "turfandhardscape"]],
      accent: ["#0D6E47", "#0A5C3B", "#5EE39A"],
      badge: "24/7 Instant Estimate Scheduling", cta: "Get Free 3D Design", ctaShort: "Free 3D Design",
      h1: "Resort Artificial Turf, Tour-Speed Putting Greens & Custom Pavers Built for {city} Weather.",
      sub: "{name} designs and builds backyards that stay green, cool and playable all year. See your yard in 3D, then book a free on-site design and measure.",
      trust: [["Licensed & Insured", "Local crews you can call"], ["Free On-Site Design", "3D layout on your visit"], ["Cool-Touch Turf", "Made for hot summers"], ["Answered 24/7", "Every call and request"]],
      builder: ["Build Your Backyard", "Tap everything you want. We show it on your 3D lot below.", "Get My Free 3D Backyard Design"],
      zones: [["green", "Custom Golf Putting Green", "#26884A", 1], ["turf", "Heat-Block Resort Lawn", "#46994A", 1], ["pavers", "Travertine & Porcelain Pavers", "#D9C7A2", 1], ["pool", "Pool Deck, Firepit & Outdoor Kitchen", "#3BB0DE", 1], ["pet", "Antimicrobial Pet Turf", "#5FAE5B", 0]],
      lot: ["3D backyard view", "Your backyard, from above, in 3D.", "Tap any {city} area (or type an address) to see a 3D backyard and putting-green layout."],
      areas: ["Central {city}", "North {city}", "East {city}", "West {city}", "South {city}"],
      notes: ["Afternoon sun from the west. We set the green in morning light and shade the patio side.", "Big views and open sun. Cool-touch turf and a light porcelain deck keep it comfortable.", "Mature trees and morning shade. We grade around roots and pick turf made for part shade.", "Rocky or sloped lots. We cut a level pad and blend the edges into the yard.", "Big lots and runoff. We plan drainage first, then the turf, green and patio zones."],
      spec: [["Putting green", "Custom contours, multiple cups, a fringe collar and a sand bunker."], ["Drainage base", "Laser-graded crushed aggregate, compacted and sloped away from the house so storms drain fast."]],
      pins: ["Aggregate base", "Slope away from house", "Flush-through turf"],
      work: ["Signature work", "Golf greens and outdoor living, built here.", "Every yard is designed for the way your family uses it.",
        [[R + "putting-green.jpg?v=164", "Multi-hole artificial putting green with white flags and a sand bunker", "Multi-Hole Putting Greens", "Contoured greens with a fringe collar and sand bunker."],
         [R + "pool-deck.jpg?v=164", "Ivory travertine pool deck with lounge chairs and palm trees", "Cool-Touch Pool Decks & Patios", "Travertine and porcelain that stay comfortable on bare feet."],
         [R + "firepit-pergola.jpg?v=164", "Sunken stone firepit lounge with a lit pergola at dusk", "Firepits, Pergolas & Grill Islands", "Evening spaces with built-in seating and a full grill island."],
         [R + "k9-turf.jpg?v=164", "Golden retriever lying on clean green pet turf", "Odor-Free Pet Turf", "Antimicrobial pet turf over a flush-through base."]]],
      img: { hero: R + "hero-backyard.jpg?v=164", heroAlt: "Luxury backyard with a multi-hole putting green and travertine pool deck at golden hour", before: R + "estate-before.jpg?v=164", after: R + "estate-after.jpg?v=164", tour: R + "estate-sunset.jpg?v=164", tourAlt: "Estate backyard at sunset with a putting green, pool deck and firepit" },
      ba: ["Before & After: Raw Lot → Resort Backyard", "Slide left and right to turn a raw dirt yard into a finished putting green and patio.", ["Laser-Graded Base", "Tour-Speed Turf", "Coping & Fire Feature"]],
      tour: ["Putting Green & Pool Deck Showcase", "Your real project video drops right into this banner spot.", ["01 · Multi-Hole Putting Greens", "02 · Cool-Touch Pool Decks", "03 · Firepits & Night Lighting · Ready for Your Real Video"]],
      steps: ["White-glove build process", "Four steps from first visit to first putt.", [["Free On-Site Measure & 3D Layout", "A designer walks your yard, measures it and builds your 3D plan."], ["Turf, Stone & Border Picks", "Pick your green speed, turf blend, pavers and border with samples in hand."], ["Graded Aggregate Base", "We dig, grade and compact a base built for storm season."], ["Install & Final Walkthrough", "Seamless turf, crisp edges and a walkthrough before we leave."]]],
      faq: ["Homeowner questions", "Ask about turf, greens or pavers...", [
        ["Does turf get hot?", "Our cool-touch turf uses heat-blocking blades, so it runs cooler than standard turf. A quick rinse cools it down in seconds.", "hot heat cool burn"],
        ["How fast is the green?", "Most homeowners pick a speed close to a real golf green. We can roll it slower for kids or faster for serious practice.", "fast speed green putt golf"],
        ["Porcelain or travertine?", "Porcelain stays cooler and resists stains. Travertine has a classic resort look. We bring samples to your visit.", "porcelain travertine paver stone patio deck"],
        ["What's under it?", "A graded crushed-stone base, compacted in layers and sloped away from your house so rain drains fast.", "base drain rain under gravel"],
        ["Is it good for dogs?", "Yes. Our pet turf sits on a flush-through base, so it rinses clean and stays odor-free.", "dog pet odor smell"],
        ["How long does it take?", "Most backyards are installed in days, not weeks. Your designer gives you the exact schedule after the visit.", "long time days weeks schedule"]]],
      quote: ["Schedule Free On-Site 3D Yard Design & Measurement", "Street Address", ["Custom golf putting green", "Resort artificial lawn", "Travertine or porcelain pavers", "Pool deck, firepit or outdoor kitchen", "Pet turf", "The whole backyard"], "Book My Free On-Site Design", "A designer texts you to pick your on-site time."],
      foot: "Resort turf, putting greens and pavers for {city} and nearby. Licensed, bonded and insured."
    },
    gc: {
      label: "Commercial GC & Facilities",
      words: ["general contractor", "contractor", "commercial", "construction", "facilit", "tenant", "build-out", "buildout", "gc", "warehouse", "tepcon"],
      parts: [["Commercial Builders", "commercialbuilders"], ["Construction Group", "constructiongroup"], ["Facility Services", "facilityservices"], ["Build Group", "buildgroup"]],
      accent: ["#1F4E79", "#173C5E", "#8CC4F2"],
      badge: "24/7 Bid & Service Request Desk", cta: "Request a Site Walk", ctaShort: "Site Walk",
      h1: "Commercial Construction, Tenant Build-Outs & Facility Service Across {city}.",
      sub: "{name} builds, renovates and maintains offices, warehouses, clinics and retail spaces. See your site in 3D, then book a free site walk and scope.",
      trust: [["Licensed & Bonded", "Commercial general contractor"], ["Free Site Walk", "Scope and schedule on your visit"], ["One Point of Contact", "From bid to punch list"], ["Answered 24/7", "Bids, service calls, emergencies"]],
      builder: ["Scope Your Project", "Tap what you need. We map it on your 3D site below.", "Get My Free Site Walk & Scope"],
      zones: [["shell", "Ground-Up Building or Addition", "#B9C3CF", 1], ["ti", "Tenant Build-Out & Remodel", "#8CC4F2", 1], ["lot", "Parking Lot, Concrete & Site Work", "#4B5563", 1], ["roof", "Roofing & Building Envelope", "#9CA3AF", 0], ["fm", "Facility Maintenance Plan", "#F4B63B", 1]],
      lot: ["3D site view", "Your site, from above, in 3D.", "Tap any {city} area (or type an address) to see a 3D site plan with building, build-out and lot zones."],
      areas: ["Downtown {city}", "North {city} Business Park", "{city} Industrial Corridor", "{city} Medical District", "{city} Retail Centers"],
      notes: ["Tight downtown lots. We plan staging, deliveries and after-hours work around your neighbors.", "Office parks. We phase build-outs so tenants keep working.", "Big slabs and dock doors. We plan heavy-load concrete and truck turns first.", "Clinics and medical offices. We plan clean, quiet phases around patient hours.", "Retail strips. We keep storefronts open and signage visible during work."],
      spec: [["Building & build-out", "Ground-up, additions and interior build-outs, scheduled around your business."], ["Site & lot work", "Concrete, asphalt, striping and drainage planned before the first pour."]],
      pins: ["Phased schedule", "Safety plan", "Daily site photos"],
      work: ["Recent work", "Buildings, build-outs and facilities, done right.", "Every job runs on one schedule your team can see.",
        [[M + "gc-hero.jpg", "New commercial office and warehouse building with a fresh parking lot", "Ground-Up Commercial Buildings", "Offices, warehouses and flex space, built start to finish."],
         [M + "gc-detail.jpg", "Bright new warehouse interior with a polished floor and LED lights", "Warehouse & Office Build-Outs", "Polished floors, lighting, racking and office mezzanines."],
         [M + "gc-after.jpg", "Finished commercial building with a fresh striped parking lot", "Parking Lots & Site Work", "Concrete, asphalt, striping and drainage."],
         [M + "gc-before.jpg", "Graded construction pad with survey stakes and an excavator", "Site Prep & Grading", "Clearing, grading and pads ready for the build."]]],
      img: { hero: M + "gc-hero.jpg", heroAlt: "New commercial office and warehouse building at golden hour", before: M + "gc-before.jpg", after: M + "gc-after.jpg", tour: M + "gc-detail.jpg", tourAlt: "New warehouse interior with a polished floor and LED high-bay lights" },
      ba: ["Before & After: Dirt Pad → Finished Building", "Slide left and right to turn a graded pad into a finished building and lot.", ["Grading & Footings", "Shell & Roof", "Build-Out & Paving"]],
      tour: ["Commercial Build Showcase", "Your real project video drops right into this banner spot.", ["01 · Ground-Up Commercial Buildings", "02 · Warehouse & Office Build-Outs", "03 · Lots, Concrete & Site Work · Ready for Your Real Video"]],
      steps: ["How we build", "Four steps from site walk to keys.", [["Free Site Walk & Scope", "We walk the site, measure and write a clear scope."], ["Plans, Permits & Schedule", "Drawings, permits and one schedule everyone can see."], ["Build With Daily Updates", "Safe, clean job sites and daily photo updates."], ["Punch List & Handover", "We close every item and hand over the keys."]]],
      faq: ["Owner & property manager questions", "Ask about build-outs, repairs or bids...", [
        ["Do you do tenant build-outs?", "Yes. Offices, clinics, retail and warehouse build-outs, phased so your tenants keep working.", "tenant build out remodel office retail"],
        ["Can you work after hours?", "Yes. We schedule loud or messy work after hours or on weekends when your space needs to stay open.", "after hours night weekend open"],
        ["Do you handle permits?", "Yes. We pull the permits and schedule the inspections as part of the job.", "permit inspection city code"],
        ["Do you do service calls?", "Yes. Facility maintenance plans and service calls for doors, roofs, lots and repairs.", "service repair maintenance call"],
        ["How do bids work?", "Book a free site walk. We scope the job and send a clear written bid.", "bid quote estimate scope"],
        ["How fast can you start?", "Your project manager gives you a real start date after the site walk.", "start fast soon when schedule"]]],
      quote: ["Request a Free Site Walk & Scope", "Project Address", ["Ground-up building or addition", "Tenant build-out or remodel", "Parking lot, concrete or site work", "Roofing or building envelope", "Facility maintenance plan", "Something else"], "Book My Free Site Walk", "A project manager texts you to pick a site walk time."],
      foot: "Commercial construction, build-outs and facility service for {city} and nearby. Licensed, bonded and insured."
    },
    roof: {
      label: "Roofing & Solar",
      words: ["roof", "solar", "shingle", "gutter", "storm", "panel"],
      parts: [["Roofing & Solar", "roofingandsolar"], ["Roof & Solar", "roofandsolar"], ["Roofing Pros", "roofingpros"], ["Roof Works", "roofworks"]],
      accent: ["#9A3412", "#7C2D12", "#FDBA74"],
      badge: "24/7 Storm & Estimate Line", cta: "Get Free Roof Inspection", ctaShort: "Free Inspection",
      h1: "New Roofs, Storm Repairs & Solar Panels Built for {city} Weather.",
      sub: "{name} inspects, repairs and replaces roofs and installs solar panels. See your roof in 3D, then book a free inspection.",
      trust: [["Licensed & Insured", "Local roofing crews"], ["Free Inspection", "Photos of every issue"], ["Storm Help", "Insurance claim support"], ["Answered 24/7", "Leaks and storm calls"]],
      builder: ["Plan Your Roof", "Tap what you need. We show it on your 3D home below.", "Get My Free Roof Inspection"],
      zones: [["roof", "Full Roof Replacement", "#3F3F46", 1], ["repair", "Storm & Leak Repair", "#F97316", 1], ["solar", "Solar Panels", "#1E3A8A", 1], ["gutter", "Gutters & Downspouts", "#9CA3AF", 0], ["attic", "Attic Vents & Insulation", "#FCD34D", 0]],
      lot: ["3D roof view", "Your roof, from above, in 3D.", "Tap any {city} area (or type an address) to see a 3D roof and solar layout."],
      areas: ["Central {city}", "North {city}", "East {city}", "West {city}", "South {city}"],
      notes: ["South- and west-facing roof planes get the most sun. That is where solar panels go first.", "Wind-exposed roofs. We use high-wind shingles and extra fasteners at the edges.", "Shady trees. We plan solar on the open planes and clean gutters on the rest.", "Older homes. We check decking and vents before the new roof goes on.", "Low-slope sections. We use the right membrane so water never sits."],
      spec: [["Roof system", "New decking where needed, ice and water shield, quality shingles and ridge vents."], ["Solar layout", "Panels placed on the sunniest roof planes with clean, sealed mounts."]],
      pins: ["Sealed mounts", "Ridge venting", "Drip edge"],
      work: ["Recent work", "Roofs and solar, done right the first time.", "Every job starts with a free inspection and clear photos.",
        [[M + "roof-after.jpg", "New charcoal shingle roof with gutters and solar panels", "Full Roof Replacements", "Tear-off, new decking where needed and a clean new roof."],
         [M + "roof-detail.jpg", "Black solar panels on a new shingle roof", "Solar Panel Installs", "Clean panel rows on the sunniest roof planes."],
         [M + "roof-before.jpg", "Old worn roof with curling shingles and storm damage", "Storm & Leak Repair", "Fast tarping, repairs and insurance claim photos."],
         [M + "roof-hero.jpg", "Home with a new charcoal roof and rooftop solar at golden hour", "Roof + Solar Together", "One crew, one schedule, one clean finish."]]],
      img: { hero: M + "roof-hero.jpg", heroAlt: "Home with a new charcoal roof and rooftop solar panels at golden hour", before: M + "roof-before.jpg", after: M + "roof-after.jpg", tour: M + "roof-detail.jpg", tourAlt: "Close-up of black solar panels on a new shingle roof" },
      ba: ["Before & After: Storm-Worn Roof → New Roof & Solar", "Slide left and right to turn an old roof into a new roof with solar.", ["Tear-Off & Decking", "New Shingles & Vents", "Solar & Gutters"]],
      tour: ["Roof & Solar Showcase", "Your real project video drops right into this banner spot.", ["01 · Full Roof Replacements", "02 · Solar Panel Installs", "03 · Storm Repair · Ready for Your Real Video"]],
      steps: ["How we work", "Four steps from inspection to done.", [["Free Inspection & Photos", "We check every plane and show you photos."], ["Clear Plan & Material Picks", "Pick your shingle color and solar layout."], ["Clean, Fast Install", "Most roofs are done in a day or two."], ["Final Walkthrough & Cleanup", "Magnet sweep, cleanup and a walkthrough."]]],
      faq: ["Homeowner questions", "Ask about roofs, leaks or solar...", [
        ["Do I need a new roof?", "Book a free inspection. We show you photos of every issue and tell you if a repair will do.", "new replace need old"],
        ["Can you help with insurance?", "Yes. We take storm damage photos and help you through the claim.", "insurance claim storm hail wind"],
        ["Is my roof good for solar?", "We check the sun on each roof plane and show you the best spots on your 3D layout.", "solar panel sun power"],
        ["How long does it take?", "Most roofs are done in a day or two. Your crew lead gives you the exact schedule.", "long time days schedule"],
        ["Do you fix leaks?", "Yes. Call any time and we come out to stop the leak and fix the cause.", "leak drip water ceiling"],
        ["Do you clean up?", "Yes. We tarp your yard, magnet-sweep for nails and haul everything away.", "clean nails mess yard"]]],
      quote: ["Schedule Your Free Roof Inspection", "Home Address", ["Full roof replacement", "Storm or leak repair", "Solar panels", "Gutters and downspouts", "Roof + solar together", "Not sure yet"], "Book My Free Inspection", "An inspector texts you to pick a time."],
      foot: "Roofing, storm repair and solar for {city} and nearby. Licensed and insured."
    },
    home: {
      label: "HVAC, Plumbing & Electrical",
      words: ["hvac", "plumb", "electric", "heating", "cooling", "air condition", "furnace", "water heater", "drain"],
      parts: [["Heating & Air", "heatingandair"], ["Plumbing & Air", "plumbingandair"], ["Home Services", "homeservices"], ["Comfort Pros", "comfortpros"]],
      accent: ["#1D4ED8", "#1E40AF", "#93C5FD"],
      badge: "24/7 Same-Day Service Line", cta: "Book Service Today", ctaShort: "Book Service",
      h1: "Heating, Cooling, Plumbing & Electrical Service Across {city}, 24/7.",
      sub: "{name} fixes, installs and maintains the systems that keep your home running. See your home in 3D, then book service today.",
      trust: [["Licensed & Insured", "Trained local techs"], ["Same-Day Service", "When you call early"], ["Upfront Options", "Before any work starts"], ["Answered 24/7", "Nights, weekends, holidays"]],
      builder: ["What Do You Need?", "Tap everything you need. We show it on your 3D home below.", "Book My Service Visit"],
      zones: [["ac", "AC Repair & New Systems", "#60A5FA", 1], ["heat", "Furnace & Heat Pump", "#F97316", 1], ["water", "Water Heater & Plumbing", "#22D3EE", 1], ["panel", "Electrical Panel & Wiring", "#FACC15", 0], ["plan", "Yearly Tune-Up Plan", "#34D399", 0]],
      lot: ["3D home view", "Your home's systems, from above, in 3D.", "Tap any {city} area (or type an address) to see where your systems sit and what we check."],
      areas: ["Central {city}", "North {city}", "East {city}", "West {city}", "South {city}"],
      notes: ["Older homes. We check wiring, panels and venting on every visit.", "Newer homes. We tune systems so warranties stay valid.", "Hard water areas. We check water heaters and fixtures for buildup.", "Big homes. We balance airflow so every room feels the same.", "Rentals and multi-units. We schedule around tenants."],
      spec: [["Comfort systems", "AC, furnace and heat pump repair, tune-ups and new installs."], ["Plumbing & electrical", "Water heaters, drains, leaks, panels and wiring by licensed techs."]],
      pins: ["Safety check", "Clean install", "Tune-up reminder"],
      work: ["Recent work", "Comfort, water and power, handled.", "One call covers heating, cooling, plumbing and electrical.",
        [[M + "home-hero.jpg", "Modern home with a new outdoor AC condenser unit", "AC Repair & New Systems", "Fast repairs and high-efficiency new systems."],
         [M + "home-after.jpg", "New furnace, tankless water heater and modern electrical panel", "Furnaces, Water Heaters & Panels", "Clean, code-ready installs in one visit."],
         [M + "home-detail.jpg", "Modern smart thermostat on a light gray wall", "Smart Thermostats & Tune-Ups", "Yearly tune-ups that keep bills down."],
         [M + "home-before.jpg", "Old furnace, water heater and dated electrical panel", "Repairs & Replacements", "From old and risky to safe and efficient."]]],
      img: { hero: M + "home-hero.jpg", heroAlt: "Modern home at golden hour with a new outdoor AC unit", before: M + "home-before.jpg", after: M + "home-after.jpg", tour: M + "home-hero.jpg", tourAlt: "Modern home with a new high-efficiency AC unit" },
      ba: ["Before & After: Old Utility Corner → New Systems", "Slide left and right to see an old furnace, water heater and panel replaced.", ["Safe Removal", "New Furnace & Water Heater", "New Panel & Cleanup"]],
      tour: ["Home Systems Showcase", "Your real project video drops right into this banner spot.", ["01 · AC Repair & New Systems", "02 · Furnaces & Water Heaters", "03 · Panels & Wiring · Ready for Your Real Video"]],
      steps: ["How service works", "Four steps from your call to done.", [["Call or Book Online", "Answered 24/7. Pick a time that works."], ["Tech Arrives & Checks", "A licensed tech finds the cause."], ["Clear Options First", "You pick the fix before any work starts."], ["Fixed, Tested & Clean", "We test it, clean up and set your next tune-up."]]],
      faq: ["Homeowner questions", "Ask about heating, cooling, plumbing or electrical...", [
        ["Can you come today?", "Often, yes. Call early and we work to get a tech out the same day.", "today same day now fast emergency"],
        ["My AC stopped working.", "Check the thermostat and breaker first. If it is still out, book a visit and a tech will find the cause.", "ac air cool cooling broken"],
        ["My water heater is leaking.", "Turn off the water to the heater and call us. We repair or replace it fast.", "water heater leak hot"],
        ["Do you do electrical?", "Yes. Panels, outlets, wiring and lighting by licensed electricians.", "electric panel outlet wiring breaker"],
        ["Do you have tune-up plans?", "Yes. A yearly plan covers heating and cooling tune-ups and reminds you when it is time.", "plan tune maintenance yearly"],
        ["Do you work weekends?", "Yes. Calls are answered 24/7, including nights and weekends.", "weekend night holiday"]]],
      quote: ["Book Your Service Visit", "Home Address", ["AC repair or new system", "Furnace or heat pump", "Water heater or plumbing", "Electrical panel or wiring", "Yearly tune-up plan", "Not sure yet"], "Book My Service Visit", "A dispatcher texts you to confirm your time window."],
      foot: "Heating, cooling, plumbing and electrical service for {city} and nearby. Licensed and insured."
    },
    fleet: {
      label: "Limo, Charter & Trucking Fleet",
      words: ["limo", "limousine", "charter", "black car", "chauffeur", "shuttle", "trucking", "fleet", "bus", "sprinter", "transport"],
      parts: [["Limousine", "limousine"], ["Black Car", "blackcar"], ["Charter & Limo", "charterandlimo"], ["Fleet Services", "fleetservices"]],
      accent: ["#8A5A12", "#6F480E", "#F4C77A"],
      badge: "24/7 Reservations & Dispatch Line", cta: "Get a Fast Quote", ctaShort: "Get Quote",
      h1: "Black Car, Limousine, Charter & Fleet Service Across {city}, 24/7.",
      sub: "{name} moves executives, wedding parties, groups and freight on time. See your route in 3D, then book your ride or request a quote.",
      trust: [["Licensed & Insured", "Commercial fleet coverage"], ["Professional Chauffeurs", "Vetted and trained"], ["Flight Tracking", "We watch your arrival"], ["Answered 24/7", "Every call and request"]],
      builder: ["Plan Your Trip", "Tap what you need. We show it on your 3D route below.", "Get My Fast Quote"],
      zones: [["air", "Airport Transfers", "#60A5FA", 1], ["corp", "Corporate & Executive Travel", "#0F172A", 1], ["event", "Weddings, Proms & Events", "#F4C77A", 1], ["group", "Group Charters & Shuttles", "#A78BFA", 0], ["freight", "Trucking & Fleet Runs", "#9CA3AF", 0]],
      lot: ["3D route view", "Your trip, from above, in 3D.", "Tap any {city} pickup area (or type an address) to see a 3D route with pickup, stops and drop-off."],
      areas: ["{city} Airport", "Downtown {city} Hotels", "{city} Convention Center", "{city} Suburbs", "{city} Wine & Event Venues"],
      notes: ["Airport pickups. We track your flight and adjust for early or late arrivals.", "Hotel pickups. Your chauffeur waits curbside or in the lobby.", "Event days. We plan routes around traffic and road closures.", "Suburban pickups. We confirm the address and gate codes ahead of time.", "Venue runs. We stage the vehicle for a smooth, on-time exit."],
      spec: [["Vehicles", "Sedans, SUVs, stretch limousines, executive vans and coaches."], ["Dispatch", "Need a mid-trip change or dispatcher? Live Transfer to the team, any hour."]],
      pins: ["Flight tracking", "Live dispatch", "On-time pickup"],
      work: ["Our fleet", "Clean vehicles, pro chauffeurs, every ride.", "From one executive to a full wedding party.",
        [[M + "fleet-hero.jpg", "Black stretch limousine and executive van at a hotel entrance at dusk", "Limousines & Executive Vans", "Stretch limousines and executive vans for any group."],
         [M + "fleet-detail.jpg", "Luxury limousine cabin with leather seats and blue LED lighting", "First-Class Cabins", "Leather seats, chilled water and quiet rides."],
         [M + "fleet-after.jpg", "Detailed black sedan, van and white truck in a lit fleet yard", "Fleet & Trucking Runs", "Scheduled fleet and freight runs, tracked start to finish."],
         [M + "fleet-before.jpg", "Fleet sedan and van before detailing", "Detailed Before Every Trip", "Every vehicle is cleaned and checked before pickup."]]],
      img: { hero: M + "fleet-hero.jpg", heroAlt: "Black stretch limousine and executive van at a downtown hotel at dusk", before: M + "fleet-before.jpg", after: M + "fleet-after.jpg", tour: M + "fleet-detail.jpg", tourAlt: "Luxury limousine cabin with leather seats and blue lighting at night" },
      ba: ["Before & After: Dusty Lot → Ride-Ready Fleet", "Slide left and right to see vehicles prepped and ready for pickup.", ["Wash & Detail", "Safety Check", "Staged for Pickup"]],
      tour: ["Fleet Showcase", "Your real fleet video drops right into this banner spot.", ["01 · Limousines & Executive Vans", "02 · First-Class Cabins", "03 · Fleet & Trucking Runs · Ready for Your Real Video"]],
      steps: ["How booking works", "Four steps from call to drop-off.", [["Call or Book Online", "Answered 24/7. Tell us the trip."], ["Fast Quote & Vehicle Pick", "Pick the vehicle that fits your group."], ["Confirmation & Reminders", "Texts with your chauffeur and pickup time."], ["On-Time Pickup", "Your chauffeur arrives early and tracks your flight."]]],
      faq: ["Rider questions", "Ask about airport rides, events or groups...", [
        ["Do you track flights?", "Yes. We track your flight and adjust pickup for early or late arrivals.", "flight airport track late early"],
        ["What vehicles do you have?", "Sedans, SUVs, stretch limousines, executive vans and coaches. Tell us your group size.", "vehicle car suv van limo bus"],
        ["Can I book for a wedding?", "Yes. Weddings, proms and events with route planning and red-carpet service.", "wedding prom event party"],
        ["Can I change my trip?", "Yes. Call any time and we connect you to dispatch with a Live Transfer.", "change trip dispatch stop"],
        ["Do you run freight?", "Yes. Scheduled trucking and fleet runs with tracking start to finish.", "truck freight fleet haul"],
        ["How do I get a quote?", "Fill in the form or call. We send a fast quote for your trip.", "quote cost estimate book"]]],
      quote: ["Request Your Fast Trip Quote", "Pickup Address", ["Airport transfer", "Corporate or executive travel", "Wedding, prom or event", "Group charter or shuttle", "Trucking or fleet run", "Something else"], "Get My Fast Quote", "A reservation agent texts you with your quote."],
      foot: "Black car, limousine, charter and fleet service for {city} and nearby. Licensed and insured."
    },
    clinic: {
      label: "Vet & Dental Clinic",
      words: ["vet", "veterinar", "animal hospital", "dental", "dentist", "orthodont", "clinic", "pet hospital"],
      parts: [["Family Dental", "familydental"], ["Animal Hospital", "animalhospital"], ["Vet Clinic", "vetclinic"], ["Dental Care", "dentalcare"]],
      accent: ["#0F766E", "#115E59", "#5EEAD4"],
      badge: "24/7 Appointment Line", cta: "Book an Appointment", ctaShort: "Book Visit",
      h1: "Gentle, Modern Care for Your Family and Pets in {city}.",
      sub: "{name} makes visits calm, quick and easy to book. Tour the clinic in 3D, then book your appointment.",
      trust: [["Licensed Doctors", "Caring, trained team"], ["New Patients Welcome", "Easy first visit"], ["Same-Week Visits", "For most needs"], ["Answered 24/7", "Book any hour"]],
      builder: ["What Brings You In?", "Tap everything you need. We show the rooms on the 3D clinic tour below.", "Book My Appointment"],
      zones: [["check", "Checkups & Cleanings", "#5EEAD4", 1], ["sick", "Sick or Urgent Visits", "#F87171", 1], ["dental", "Dental Work", "#E5E7EB", 1], ["surgery", "Surgery & Procedures", "#93C5FD", 0], ["care", "Wellness Plans", "#86EFAC", 0]],
      lot: ["3D clinic tour", "Our clinic, from above, in 3D.", "Tap any {city} area (or type an address) to see the clinic layout and the easiest way in."],
      areas: ["Central {city}", "North {city}", "East {city}", "West {city}", "South {city}"],
      notes: ["Easy parking right by the front door.", "Quiet rooms for nervous patients and pets.", "Separate waiting areas so visits stay calm.", "Same-week visits for most needs.", "Wellness plans keep checkups on schedule."],
      spec: [["Rooms", "Calm waiting area, bright exam rooms and a modern treatment suite."], ["Visits", "Checkups, cleanings, sick visits, dental work and procedures."]],
      pins: ["Calm waiting area", "Bright exam rooms", "Easy parking"],
      work: ["Our clinic", "Calm rooms, gentle care.", "A clinic designed to make every visit easy.",
        [[M + "clinic-hero.jpg", "Bright modern clinic reception with a wood desk and plants", "Welcoming Front Desk", "Quick check-in and friendly faces."],
         [M + "clinic-detail.jpg", "Clean modern exam room with soft daylight", "Bright Exam Rooms", "Modern, clean rooms for every visit."],
         [M + "clinic-after.jpg", "Remodeled clinic waiting room with modern seating", "Calm Waiting Area", "Comfortable seating and soft light."],
         [M + "clinic-before.jpg", "Dated clinic waiting room before a remodel", "Our Fresh Remodel", "We rebuilt the space around comfort."]]],
      img: { hero: M + "clinic-hero.jpg", heroAlt: "Bright modern clinic reception with a light wood desk and plants", before: M + "clinic-before.jpg", after: M + "clinic-after.jpg", tour: M + "clinic-detail.jpg", tourAlt: "Clean modern exam room with soft daylight" },
      ba: ["Before & After: Our Waiting Room Remodel", "Slide left and right to see the old waiting room and the new one.", ["New Floors & Light", "Comfortable Seating", "Calm Colors"]],
      tour: ["Clinic Tour Showcase", "Your real clinic video drops right into this banner spot.", ["01 · Welcoming Front Desk", "02 · Bright Exam Rooms", "03 · Calm Waiting Area · Ready for Your Real Video"]],
      steps: ["How visits work", "Four steps from booking to better.", [["Call or Book Online", "Answered 24/7. Pick a time that works."], ["Quick Check-In", "Short forms and a calm wait."], ["Gentle Exam & Plan", "The doctor explains every option."], ["Follow-Up Reminders", "Texts for your next visit."]]],
      faq: ["Patient questions", "Ask about visits, cleanings or new patients...", [
        ["Are you taking new patients?", "Yes. Book online or call and we set up your first visit.", "new patient first visit"],
        ["Can I get in this week?", "Most needs can be seen the same week. Call and we find the first open time.", "week soon today fast urgent"],
        ["What should I bring?", "Bring your ID, any past records and a list of medicines.", "bring records forms"],
        ["Do you send reminders?", "Yes. We text reminders before every visit.", "reminder text remind"],
        ["Do you have wellness plans?", "Yes. Plans keep checkups and cleanings on schedule.", "plan wellness checkup"],
        ["Where do I park?", "Free parking is right by the front door.", "park parking where"]]],
      quote: ["Book Your Appointment", "Home Address", ["Checkup or cleaning", "Sick or urgent visit", "Dental work", "Surgery or procedure", "Wellness plan", "Not sure yet"], "Book My Appointment", "Our front desk texts you to confirm your time."],
      foot: "Gentle, modern care for families and pets in {city} and nearby."
    },
    auto: {
      label: "Auto Dealership Group",
      words: ["dealer", "dealership", "auto", "car", "motors", "truck sales", "used cars", "service drive"],
      parts: [["Auto Group", "autogroup"], ["Motors", "motors"], ["Auto Sales", "autosales"], ["Car Center", "carcenter"]],
      accent: ["#B91C1C", "#991B1B", "#FCA5A5"],
      badge: "24/7 Sales & Service Desk", cta: "Book a Test Drive", ctaShort: "Test Drive",
      h1: "New & Used Cars, Trade-Ins and Service Across {city}.",
      sub: "{name} makes buying, trading and servicing your car simple. Tour the lot in 3D, then book a test drive or service visit.",
      trust: [["Family Owned", "Local dealer group"], ["Trade-Ins Welcome", "Fast, fair appraisals"], ["Service Drive", "Factory-trained techs"], ["Answered 24/7", "Sales and service calls"]],
      builder: ["What Are You Shopping For?", "Tap what you need. We show it on the 3D lot below.", "Book My Visit"],
      zones: [["new", "New Cars & Trucks", "#E5E7EB", 1], ["used", "Certified Used Cars", "#9CA3AF", 1], ["trade", "Trade-In Appraisal", "#FBBF24", 1], ["svc", "Service & Oil Change", "#60A5FA", 1], ["fin", "Financing Help", "#34D399", 0]],
      lot: ["3D lot view", "Our lot, from above, in 3D.", "Tap any {city} store (or type an address) to see the showroom, lot and service drive."],
      areas: ["{city} Main Store", "North {city} Store", "{city} Used Car Center", "{city} Service Center", "{city} Truck Center"],
      notes: ["Showroom up front, test drives leave from the side lot.", "Bigger SUV and truck lot on the north side.", "Certified used cars, all inspected and ready.", "Drive-in service lanes with a waiting lounge.", "Work trucks and fleet vehicles in one spot."],
      spec: [["Sales", "New and certified used cars, trucks and SUVs with fast trade-in appraisals."], ["Service", "Oil changes, tires, brakes and repairs in a clean drive-in service lane."]],
      pins: ["Showroom", "Test drive lane", "Service drive"],
      work: ["Our stores", "Shop, trade and service in one place.", "A clean showroom, a big lot and a fast service drive.",
        [[M + "auto-hero.jpg", "Modern glass car showroom with new cars at evening", "Modern Showroom", "New cars, trucks and SUVs, ready to drive."],
         [M + "auto-after.jpg", "Rows of freshly detailed cars on a lit lot at blue hour", "Certified Used Lot", "Inspected, detailed and ready to go."],
         [M + "auto-detail.jpg", "Clean dealership service bay with an SUV on a lift", "Service Drive", "Oil changes, tires, brakes and repairs."],
         [M + "auto-before.jpg", "Dusty cars on a lot before reconditioning", "Reconditioning Shop", "Every trade gets a full detail and check."]]],
      img: { hero: M + "auto-hero.jpg", heroAlt: "Modern glass car showroom with new cars at evening", before: M + "auto-before.jpg", after: M + "auto-after.jpg", tour: M + "auto-detail.jpg", tourAlt: "Clean dealership service bay with an SUV on a lift" },
      ba: ["Before & After: Trade-In → Front-Line Ready", "Slide left and right to see cars reconditioned and ready for the lot.", ["Inspection", "Repair & Detail", "Front-Line Ready"]],
      tour: ["Dealership Showcase", "Your real dealership video drops right into this banner spot.", ["01 · Modern Showroom", "02 · Certified Used Lot", "03 · Service Drive · Ready for Your Real Video"]],
      steps: ["How it works", "Four steps from shopping to driving.", [["Call or Book Online", "Answered 24/7. Pick a time."], ["Test Drive & Trade Value", "Drive it and get your trade value."], ["Simple Paperwork", "Clear steps and financing help."], ["Drive Home & Service Reminders", "Texts when your next service is due."]]],
      faq: ["Shopper questions", "Ask about test drives, trade-ins or service...", [
        ["Can I book a test drive?", "Yes. Pick a car and a time, and it will be ready when you arrive.", "test drive try"],
        ["Do you take trade-ins?", "Yes. Bring your car for a fast, fair appraisal.", "trade appraisal value sell"],
        ["Do you help with financing?", "Yes. Our team walks you through financing options.", "finance loan credit payment"],
        ["Can I book service?", "Yes. Oil changes, tires, brakes and repairs. Book online or call any time.", "service oil tire brake repair"],
        ["Are used cars inspected?", "Yes. Every certified used car is inspected and detailed.", "used certified inspect"],
        ["Are you open late?", "Calls are answered 24/7, and we set your visit for a time that works.", "open late hours weekend"]]],
      quote: ["Book Your Test Drive or Service Visit", "Your Address", ["New car, truck or SUV", "Certified used car", "Trade-in appraisal", "Service or oil change", "Financing help", "Something else"], "Book My Visit", "Our team texts you to confirm your time."],
      foot: "New and used cars, trade-ins and service for {city} and nearby."
    }
  };
  var ORDER = ["turf", "gc", "roof", "home", "fleet", "clinic", "auto"];

  function slugify(s) { return String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60); }
  function squash(s) { return String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, ""); }
  function title(s) { return String(s || "").replace(/\s+/g, " ").trim().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); }); }

  function pickPack(text) {
    var t = " " + String(text || "").toLowerCase() + " ", best = "turf", score = 0;
    ORDER.forEach(function (k) {
      var s = PACKS[k].words.reduce(function (n, w) { return n + (t.indexOf(w) !== -1 ? w.length : 0); }, 0);
      if (s > score) { score = s; best = k; }
    });
    return best;
  }

  /* One dictated sentence -> { company, city, pack }.
     "Apex Roofing in Phoenix" · "build a site for Desert Limo, Scottsdale" · "dental clinic called Bright Smiles in Mequon" */
  function parseSentence(raw) {
    var s = String(raw || "").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
    var pack = pickPack(s);
    var city = "", company = "";
    var mc = s.match(/\b(?:in|from|near|out of|serving|based in)\s+([A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]*){0,2})/);
    if (!mc) mc = s.match(/,\s*([A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]*){0,2})\s*(?:,|\.|$)/);
    if (mc) city = mc[1].replace(/\.$/, "");
    var mn = s.match(/\b(?:called|named|for)\s+([A-Z0-9][A-Za-z0-9&'.-]*(?:\s+(?:&|and|of|[A-Z0-9][A-Za-z0-9&'.-]*)){0,5})/);
    if (mn) company = mn[1];
    else {
      var lead = s.replace(/^(?:build|make|create|spin up|new)\s+(?:a\s+|an\s+)?(?:site|website|page)\s*(?:for)?\s*/i, "");
      var m2 = lead.match(/^([A-Z0-9][A-Za-z0-9&'.-]*(?:\s+(?:&|and|of|[A-Z0-9][A-Za-z0-9&'.-]*)){0,5})/);
      if (m2) company = m2[1];
    }
    if (city && company) company = company.replace(new RegExp("\\s+(?:in|of)?\\s*" + city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"), "");
    company = company.replace(/\s+(?:in|from|near|serving|based)$/i, "").trim();
    return { company: company, city: city, pack: pack };
  }

  /* About 14 .com candidates, best first: [display name, domain] */
  function candidates(company, city, packKey) {
    var p = PACKS[packKey] || PACKS.turf, out = [], seen = {};
    var c = squash(company), cy = squash(city), core = squash(String(company || "").split(/\s+/)[0]);
    var nice = title(company), niceCity = title(city);
    function add(name, dom) { dom = dom.slice(0, 63); if (dom.length > 3 && !seen[dom]) { seen[dom] = 1; out.push([name, dom + ".com"]); } }
    if (c) {
      add(nice, c);
      if (cy) add(nice + " " + niceCity, c + cy);
      p.parts.forEach(function (pt) { if (core) add(title(String(company).split(/\s+/)[0]) + " " + pt[0], core + pt[1]); });
      add(nice + " Co", c + "co");
      add(nice + " Pros", c + "pros");
      add("Get " + nice, "get" + c);
      if (cy) add(niceCity + " " + nice, cy + c);
    }
    if (cy) p.parts.forEach(function (pt) { add(niceCity + " " + pt[0], cy + pt[1]); });
    ["Premier", "Summit", "Crown", "Elite"].forEach(function (w) { add(w + " " + (niceCity ? niceCity + " " : "") + p.parts[0][0], squash(w) + cy + p.parts[0][1]); });
    ["Pinnacle", "Keystone", "Heritage", "Liberty", "Northstar", "Bluesky", "Trusted", "Golden"].forEach(function (w, i) { var pt = p.parts[i % p.parts.length]; add(w + " " + pt[0], squash(w) + pt[1]); add(w + " " + (niceCity ? niceCity + " " : "") + pt[0], squash(w) + cy + pt[1]); });
    return out.slice(0, 28);
  }

  function buildUrl(o) {
    var slug = slugify(o.company || (o.city + " " + PACKS[o.pack].label)) || "site";
    var q = ["p=" + encodeURIComponent(o.pack)];
    if (o.company) q.push("c=" + encodeURIComponent(o.company));
    if (o.city) q.push("city=" + encodeURIComponent(o.city));
    if (o.domains && o.domains.length) q.push("d=" + encodeURIComponent(o.domains.join(",")));
    return "/site/" + slug + "?" + q.join("&");
  }

  root.SITE_PACKS = { PACKS: PACKS, ORDER: ORDER, parseSentence: parseSentence, candidates: candidates, buildUrl: buildUrl, slugify: slugify, title: title, pickPack: pickPack };
})(typeof window !== "undefined" ? window : globalThis);
