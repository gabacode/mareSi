# Demo film

The film in the hero phone (`public/video/maresi-demo.mp4`) is the web app recorded frame by frame: the intro,
a search for Mondello, the beach's page with its latest analysis, then its map zooming out along the coast.
It shows the data of the day it was filmed, so film it again when the season opens.

1. Build the web app and serve it locally, from the app's repository:

   ```
   npx expo export -p web
   python3 -m http.server 8801 --bind 127.0.0.1 --directory dist
   ```

2. Film it (about two minutes; Chrome, Edge, Brave or Chromium):

   ```
   node tools/demo-film/film.mjs "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" http://127.0.0.1:8801/ 9660 /tmp/maresi-film
   ```

3. Encode it. Start at the first frame that isn't blank (usually 14) and fade to white over the last half second,
   so the loop runs back into the intro:

   ```
   cd /tmp/maresi-film
   N=$(ls f*.jpg | wc -l); LEN=$(echo "($N - 13) / 60" | bc -l)
   ffmpeg -framerate 60 -start_number 14 -i f%05d.jpg \
     -vf "crop=824:1750:0:0,scale=640:1360:flags=lanczos,fade=t=out:st=$(echo "$LEN - 0.5" | bc -l):d=0.5:color=white,format=yuv420p" \
     -c:v libx264 -preset slow -crf 26 -profile:v high -movflags +faststart -an public/video/maresi-demo.mp4
   ```

The film never uses the device's location: it finds the beach by searching for it.
