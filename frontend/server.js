const express = require("express");
const path = require("path");

const app = express();

app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

// Forward API requests to Flask backend
const BACKEND_URL = process.env.BACKEND_URL || "http://backend:5000";

app.use("/api", async (req, res) => {
    try {
        const targetURL = `${BACKEND_URL}/api${req.url}`;

        const options = {
            method: req.method,
            headers: {
                "Content-Type": "application/json"
            }
        };

        if (!["GET", "HEAD"].includes(req.method)) {
            options.body = JSON.stringify(req.body);
        }

        const response = await fetch(targetURL, options);
        const data = await response.text();

        res.status(response.status);

        if (response.headers.get("content-type")) {
            res.setHeader(
                "Content-Type",
                response.headers.get("content-type")
            );
        }

        res.send(data);

    } catch (error) {
        console.error("Backend connection error:", error);

        res.status(502).json({
            error: "Unable to connect to Flask backend"
        });
    }
});

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Frontend running on port ${PORT}`);
});