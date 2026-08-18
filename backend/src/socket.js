io = null;


// =====================================================
// INITIALIZE SOCKET.IO
// =====================================================

function initSocket(socketIO) {

    io = socketIO;

    console.log("🔌 Socket.IO initialized");

    return io;
}


// =====================================================
// SET SOCKET.IO INSTANCE
// =====================================================

function setIO(socketIO) {

    io = socketIO;

}


// =====================================================
// GET SOCKET.IO INSTANCE
// =====================================================

function getIO() {

    if (!io) {

        throw new Error(
            "Socket.IO has not been initialized"
        );

    }

    return io;

}


// =====================================================
// EMIT EXECUTION UPDATE
// =====================================================

function emitExecutionUpdate(jobId, data) {

    if (!io) {

        console.error(
            "❌ Cannot emit execution update: Socket.IO not initialized"
        );

        return;

    }


    console.log(
        `📡 Emitting execution update for job ${jobId}:`,
        data
    );


    io.emit(
        "execution:update",
        {
            jobId,
            ...data,
        }
    );

}


// =====================================================
// REGISTER SOCKET CONNECTION HANDLERS
// =====================================================

function registerSocketHandlers() {

    if (!io) {

        throw new Error(
            "Socket.IO has not been initialized"
        );

    }


    io.on(
        "connection",
        (socket) => {

            console.log(
                `🔌 Client connected: ${socket.id}`
            );


            socket.on(
                "disconnect",
                () => {

                    console.log(
                        `🔌 Client disconnected: ${socket.id}`
                    );

                }
            );

        }
    );

}


// =====================================================
// EXPORT
// =====================================================

module.exports = {

    initSocket,

    setIO,

    getIO,

    emitExecutionUpdate,

    registerSocketHandlers,

};

