<!-- PASTE THE ROUND 2 PROBLEM STATEMENT, SUBMISSION RULES AND JUDGING CRITERIA HERE (from the hackathon dashboard). Left empty on purpose. -->
1 · Your code on GitHub
We start your app from this code. If it does not start, your build cannot move ahead, so check each point:

Keep your GitHub project public, so we can open it.
Add a Docker setup file (docker-compose.yml). It lets us start your app with one command.
Open your app on a port in docker-compose.yml (for example ports: - 3000:3000). We open that port, and it must show your app, not a default server page.
Your app must start and show its main screen without any secret keys (like an OpenAI or Google key). We do not add keys for you. If a feature needs one, it can show a “key not set” message.
If your app uses environment variables, add a .env.example with placeholder values. Your app must start without a .env file.

