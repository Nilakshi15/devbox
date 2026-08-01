const executeService = require("../services/executeService");

exports.execute = async (req, res) => {

    try {

        const result = await executeService.execute(req.body);

        res.json(result);

    } catch (err) {

        res.status(500).json({
            error: err.message
        });

    }

};