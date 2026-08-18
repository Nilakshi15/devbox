require("dotenv").config();


// =====================================================
// DATABASE
// =====================================================

require("./config/db");


// =====================================================
// EXPRESS APP
// =====================================================

const app = require("./app");


// =====================================================
// HTTP SERVER
// =====================================================

const http = require("http");

const server = http.createServer(app);


// =====================================================
// SOCKET.IO
// =====================================================

const {
    Server,
} = require("socket.io");


const io = new Server(
    server,
    {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
        },
    }
);


// =====================================================
// SOCKET HELPERS
// =====================================================

const {
    setIO,
    registerSocketHandlers,
    emitExecutionUpdate,
} = require("./socket");


// Save Socket.IO instance
setIO(io);


// Register connection/disconnection handlers
registerSocketHandlers();


// =====================================================
// BULLMQ
// =====================================================

const {
    QueueEvents,
} = require("bullmq");


const redisConnection =
    require("./config/redis");


// =====================================================
// PORT
// =====================================================

const PORT =
    process.env.PORT || 5000;


// =====================================================
// EXECUTION QUEUE EVENTS
// =====================================================

const executionEvents =
    new QueueEvents(
        "execution",
        {
            connection:
                redisConnection,
        }
    );


// =====================================================
// QUEUE EVENTS READY
// =====================================================

executionEvents.on(
    "ready",
    () => {

        console.log(
            "📡 Execution events listening"
        );

    }
);


// =====================================================
// JOB COMPLETED
// =====================================================

executionEvents.on(
    "completed",
    ({
        jobId,
        returnvalue,
    }) => {

        let result =
            returnvalue;


        // ---------------------------------------------
        // Parse serialized result if necessary
        // ---------------------------------------------

        try {

            if (
                typeof returnvalue ===
                "string"
            ) {

                result =
                    JSON.parse(
                        returnvalue
                    );

            }

        } catch (error) {

            console.error(
                "⚠️ Failed to parse job result:",
                error.message
            );

        }


        console.log(
            `📦 Job ${jobId} completed`
        );


        console.log(
            "📦 Result:",
            result
        );


        // ---------------------------------------------
        // Emit Socket.IO update
        // ---------------------------------------------

        emitExecutionUpdate(
            jobId,
            {
                status: "completed",
                result,
            }
        );

    }
);


// =====================================================
// JOB FAILED
// =====================================================

executionEvents.on(
    "failed",
    ({
        jobId,
        failedReason,
    }) => {

        console.log(
            `❌ Job ${jobId} failed: ${failedReason}`
        );


        emitExecutionUpdate(
            jobId,
            {
                status: "failed",

                result: null,

                error:
                    failedReason ||
                    "Job execution failed",
            }
        );

    }
);


// =====================================================
// QUEUE EVENTS ERROR
// =====================================================

executionEvents.on(
    "error",
    (error) => {

        console.error(
            "❌ QueueEvents error:",
            error.message
        );

    }
);


// =====================================================
// SERVER ERROR
// =====================================================

server.on(
    "error",
    (error) => {

        if (
            error.code ===
            "EADDRINUSE"
        ) {

            console.error(
                `❌ Port ${PORT} is already in use.`
            );

            console.error(
                "Stop the existing server or change PORT in .env."
            );

            return;

        }


        console.error(
            "❌ Server error:",
            error
        );

    }
);


// =====================================================
// START SERVER
// =====================================================

server.listen(
    PORT,
    () => {

        console.log(
            `🚀 DevBox server running on port ${PORT}`
        );

        console.log(
            "🔌 Socket.IO ready"
        );

    }
);


// =====================================================
// GRACEFUL SHUTDOWN
// =====================================================

async function shutdown(signal) {

    console.log(
        `\n🛑 ${signal} received. Shutting down server...`
    );


    try {

        await executionEvents.close();


        io.close();


        server.close(
            () => {

                console.log(
                    "✅ DevBox server shut down successfully"
                );

                process.exit(0);

            }
        );

    } catch (error) {

        console.error(
            "❌ Server shutdown error:",
            error.message
        );

        process.exit(1);

    }

}


// =====================================================
// PROCESS SIGNALS
// =====================================================

process.on(
    "SIGINT",
    () => shutdown("SIGINT")
);


process.on(
    "SIGTERM",
    () => shutdown("SIGTERM")
);
