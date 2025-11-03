import { createServer } from "http";
import { readFile, writeFile } from "fs/promises";
import crypto from "crypto";
import path from "path";

const DATA_FILE = path.join("data", "url.json");

const serverFile = async (res, filepath, contentType) => {
    try {
        const data = await readFile(filepath);
        res.writeHead(200, { "Content-Type": contentType });
        res.end(data);
    } catch (err) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("Internal Server Error");
    }
};

const loadLinks = async () => {
    try {
        const data = await readFile(DATA_FILE, "utf8");
        const parsed = JSON.parse(data);
        return parsed;
    } catch (err) {
        if (err.code === "ENOENT" || err instanceof SyntaxError) {
            // File doesn't exist or contains invalid JSON
            await writeFile(DATA_FILE, JSON.stringify({}));
            return {};
        }
        throw err;
    }
};

const saveLinks = async (links) => {
    await writeFile(DATA_FILE, JSON.stringify(links, null, 2));
};

const server = createServer(async (req, res) => {
    if (req.method === "GET") {
        if (req.url === "/") {
            return serverFile(res, path.join("public", "index.html"), "text/html");
        } else if (req.url === "/style.css") {
            return serverFile(res, path.join("public", "style.css"), "text/css");
        } else if (req.url === "/links") {
            const links = await loadLinks();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(links));
            return;

            
        } else if (req.url === "/script.js") {
            return serverFile(res, path.join("public", "script.js"), "text/javascript");
        } else if (req.url === "/data/url.json") {
            return serverFile(res, path.join("data", "url.json"), "application/json");
        } else {
            // Check if the URL matches a shortcode
            const shortcode = req.url.slice(1); // Remove leading slash
            const links = await loadLinks();
            
            if (links[shortcode]) {
                res.writeHead(302, { "Location": links[shortcode] });
                res.end();
                return;
            }
            
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("Not Found");
        }
    }

    if (req.method === "POST" && req.url === "/shorten") {
        let body = "";
        req.on("data", (chunk) => {
            body += chunk.toString();
        });
        req.on("end", async () => {
            try {
                const { url, shortcode } = JSON.parse(body);

                if (!url) {
                    res.writeHead(400, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ error: "URL is required" }));
                    return;
                }

                const links = await loadLinks();
                const finalShortCode = shortcode || crypto.randomBytes(4).toString("hex");

                if (links[finalShortCode]) {
                    res.writeHead(409, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ error: "Shortcode already exists" }));
                    return;
                }

               links[finalShortCode] = url;
               await saveLinks(links);
               res.writeHead(201, { "Content-Type": "application/json" });
               res.end(JSON.stringify({ shortcode: finalShortCode }));
            } catch (error) {
                res.writeHead(500, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: "Internal Server Error" }));
            }
        });
    }
});

server.listen(3000, () => {
    console.log("Server is running on port 3000");
}); 