PUT IT ONLINE (Render.com)
1. Make a free GitHub account, create a PRIVATE repository, upload these files.
2. On render.com: New > Web Service > pick the repository.
   Build command: (leave empty, or "npm install")   Start command: npm start
3. Add environment variables:
   MAIN_LINK   = your full private link, ending with your code (no /generer)
     GENERATE_BODY = only if the Payload tab showed something: paste it here.
     For variety, paste a list of several: [ {...}, {...} ] and one is picked at random
4. Deploy, then share only the new Render address, and only with your helpers
   (anyone who has it can generate posts).

Never put your private link inside any of the files.
The latest post is forgotten whenever the server restarts (free plans sleep when unused).
