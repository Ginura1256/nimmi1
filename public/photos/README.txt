HOW TO ADD YOUR OWN PHOTOS FOR DEPLOYMENT
==========================================

1. Copy your photo files (.jpg, .png, .webp) into this folder:
   public/photos/

2. Open `manifest.json` in this same folder and set `"file"` to your filename, e.g.:
   {
     "file": "our-trip.jpg",
     "title": "Beach Sunset",
     "caption": "Our favorite evening by the water.",
     "date": "August 2025",
     "zone": "lakeside"
   }

   Valid zones: "meadow", "lakeside", "pinewood", "overlook"
   Leave "file": "" empty if you want to keep the starter illustrated card for a slot.

3. You can add as many objects to the list in `manifest.json` as you want!
   Then run `npm run build` and deploy the `dist/` folder.
