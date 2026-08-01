const express = require("express");
const cors = require("cors");

const executeRoutes = require("./routes/executeRoutes");

const app = express();

app.use(cors());

app.use(express.json());

app.use("/execute", executeRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "DevBox API Running"
    });
});

module.exports = app;