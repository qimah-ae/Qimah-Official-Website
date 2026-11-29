# Qimah website

The site is static HTML, CSS, and JavaScript. It has no app dependencies or build step.

## Local development

From the repository root, start the development server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Load the page in a browser. To verify the server from the terminal, run:

```sh
curl -fsS http://127.0.0.1:8000/ > /dev/null
```

Open the Dune & Grain website demo, switch the layout to Mobile, and send its sample quote request. Confirm the lead inbox receives it, assigns it to Layla, and creates a follow-up task. Try Replay to run the simulation again.

## Contact

Edit the public contact numbers in `contact-config.js`. The enquiry form prepares a draft for the configured WhatsApp number. The visitor reviews and sends it in WhatsApp. Sample Dune & Grain enquiries run entirely in the browser.
