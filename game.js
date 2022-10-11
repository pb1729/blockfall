var canvas = document.getElementById("canvas");
var ctx = canvas.getContext("2d");
let width = canvas.clientWidth;
let height = canvas.clientHeight;

let bksz = 30;

let bktypes = [
    {
        name: "empty",
        col:  "#282038",
    },
    {
        name: "wall",
        col:  "#909080",
    },
    {
        name: "debris",
        col:  "#f0e0c8",
    },
];

for (var i = 0; i < 41; i++) {
    let r = Math.floor(128 + 100 * Math.sin(i * 6.283185307179586 * 25 / 41));
    let g = Math.floor(128 + 100 * Math.sin((i + 14) * 6.283185307179586 * 25 / 41));
    let b = Math.floor(128 + 100 * Math.sin((i + 27) * 6.283185307179586 * 25 / 41));
    bktypes.push({
        name: "block",
        col:  "#" + r.toString(16) + g.toString(16) + b.toString(16),
    });
}


function drawBlock(x, y, col) {
    ctx.beginPath();
    ctx.rect(bksz*x, bksz*y, bksz, bksz);
    ctx.fillStyle = col;
    ctx.fill();
}

function drawOutline(coordsSet) {
    lines = new Map();
    function getKey(val) {
        return (
            val[0][0].toString() + "," + val[0][1].toString()
            + "#" +
            val[1][0].toString() + "," + val[1][1].toString());
    }
    function addVal(val) {
        lines.set(getKey(val), val);
    }
    for (let coords of coordsSet) {
        let x = coords[0]; let y = coords[1];
        addVal([[x, y], [x+1, y]]);
        addVal([[x, y], [x-1, y]]);
        addVal([[x, y], [x, y+1]]);
        addVal([[x, y], [x, y-1]]);
    }
    for (let entry of lines) {
        let key = entry[0];
        let val = entry[1];
        let reverse = [val[1], val[0]];
        let reverseKey = getKey(reverse);
        if (lines.has(reverseKey)) {
            lines.delete(key);
            lines.delete(reverseKey);
        }
    }
    ctx.strokeStyle = "white";
    for (let entry of lines) {
        let val = entry[1];
        let x0 = val[0][0]; let y0 = val[0][1];
        let x1 = val[1][0]; let y1 = val[1][1];
        let xc = bksz*(x0 + 0.5); let yc = bksz*(y0 + 0.5); // center of box
        let xm = xc + (0.5*bksz - 1)*(x1 - x0); let ym = yc + (0.5*bksz - 1)*(y1 - y0); // midpoint of line
        let xs = xm + 0.5*bksz*(y1 - y0); let ys = ym + 0.5*bksz*(x1 - x0); // start
        let xe = xm + 0.5*bksz*(y0 - y1); let ye = ym + 0.5*bksz*(x0 - x1); // end
        ctx.beginPath();
        ctx.moveTo(xs, ys);
        ctx.lineTo(xe, ye);
        ctx.stroke();
    }
}

function drawWorld(level) {
    ctx.rect(0, 0, width, height);
    ctx.fillStyle = bktypes[0].col;
    ctx.fill();
    
    for (let key in level.keypressMap) {
        for (let coords of level.keypressMap[key]) {
            let x = coords[0];
            let y = coords[1];
            ctx.fillStyle = "white";
            ctx.font = "24px mono";
            ctx.fillText(key, 6 + bksz*x, bksz*(y + 1)-5);
        }
        drawOutline(level.keypressMap[key]);
    }
    
    let world = level.world;
    for (var x = 0; x < level.width; x++) {
        for (var y = 0; y < level.height; y++) {
            if (world[x][y].type !== 0) {
                drawBlock(x, y, bktypes[world[x][y].type].col);
            }
        }
    }
}

function levelToWorld(level) {
    let keypressMap = {};
    
    function addToKeypressMap(key, val) {
        if (keypressMap[key] !== undefined) {
            keypressMap[key].push(val);
        } else {
            keypressMap[key] = [val];
        }
    }
    
    let lines = level.layout.split(/\r?\n/);
    while (lines[0].length === 0) lines.shift();
    
    function getBlockType(x, y) {
        if (y < lines.length) {
            if (x < lines[y].length) {
                switch (lines[y][x]) {
                    case "#":
                        return 1;
                    case "*":
                        return 2;
                    case " ":
                        return 0;
                    default:
                        addToKeypressMap(lines[y][x], [x,y]);
                        return 0;
                }
            } else return 0;
        } else return 0;
    }
    
    let world = []
    for (let x = 0; x < level.width; x++) {
        let nextStack = [];
        for (var y = 0; y < level.height; y++) {
            nextStack.push({
                type: getBlockType(x, y),
                x: x, y:y,
            });
        }
        world.push(nextStack);
    }
    
    level.world = world;
    level.keypressMap = keypressMap;
    level.colorCounter = 1;
    level.keySemaphore = 0; // this is a fake "semaphore"
}

function getConnected(bk) {
    if (bk.connected !== undefined) {
        return bk.connected;
    } else {
        return false;
    }
}

function delConnections(world, bk) {
    if (bk.connected !== undefined) {
        bk.connected.delete(bk);
    }
}

function blockfall(level) {
    // return true if any blocks fell
    let world = level.world;
    
    let unsupported = new Set();
    let newlySupported = [];
    var ans = false;
    for (var x = 0; x < level.width; x++) {
        for (var y = 0; y < level.height; y++) {
            if (world[x][y].type !== 0) { // only want to deal with non-empty blocks here
                if (world[x][y].type == 1) {
                    newlySupported.push(world[x][y]);
                } else {
                    unsupported.add(world[x][y]);
                }
            }
        }
    }
    while (newlySupported.length > 0) {
        let bk = newlySupported.shift();
        if (bk.y > 0) {
            let aboveBk = world[bk.x][bk.y - 1];
            if (aboveBk.type !== 0) {
                if (unsupported.has(aboveBk)) {
                    unsupported.delete(aboveBk);
                    newlySupported.push(aboveBk);
                }
            }
        }
        connected = getConnected(bk);
        if (connected !== false) {
            for (let connectedBk of connected) {
                if (unsupported.has(connectedBk)) {
                    unsupported.delete(connectedBk);
                    newlySupported.push(connectedBk);
                }
            }
        }
    }
    for (var x = 0; x < level.width; x++) {
        if (unsupported.has(world[x][level.height - 1])) {
            delConnections(world, world[x][level.height - 1]);
            world[x][level.height - 1] = {type:0, x:x, y:(level.height - 1)};
            ans = true;
        }
        for (var y = level.height - 2; y >= 0; y--) {
            if (unsupported.has(world[x][y])) {
                world[x][y].y++;
                world[x][y + 1] = world[x][y];
                world[x][y] = {type:0, x:x, y:y};
                ans = true;
            }
        }
    }
    return ans;
}

function clearRows(level) {
    // return true if any rows were cleared
    let world = level.world;
    var ans = false;
    
    function delBlock(bk) {
        delConnections(world, bk);
        world[bk.x][bk.y] = {type:0, x:bk.x, y:bk.y};
    }
    
    for (let y = 0; y < level.height; y++) {
        let lastwall = false;
        for (var x = 0; x < level.width; x++) {
            if (world[x][y].type === 1) {
                if (lastwall !== false && lastwall + 1 < x) {
                    for (var i = lastwall + 1; i < x; i++) {
                        delBlock(world[i][y]);
                    }
                    ans = true;
                }
                lastwall = x;
            }
            if (world[x][y].type === 0) {
                lastwall = false;
            }
        }
    }
    updateConnections(level);
    return ans;
}

function getBkConnections(level, bkInitial) {
    let world = level.world;
    
    let connected = new Set();
    connected.add(bkInitial);
    let toVisit = [bkInitial];
    while (toVisit.length > 0) {
        let bk = toVisit.shift();
        let x = bk.x; let y = bk.y;
        let neighbours = [];
        if (x - 1 >= 0) {
            neighbours.push(world[x - 1][y]);
        }
        if (y - 1 >= 0) {
            neighbours.push(world[x][y - 1]);
        }
        if (x + 1 < level.width) {
            neighbours.push(world[x + 1][y]);
        }
        if (y + 1 < level.height) {
            neighbours.push(world[x][y + 1]);
        }
        for (let neighbour of neighbours) {
            if (!connected.has(neighbour)) {
                if (bk.connected.has(neighbour)) {
                    connected.add(neighbour);
                    toVisit.push(neighbour);
                }
            }
        }
    }
    return connected;
}

function updateConnections(level) {
    let world = level.world;
    let visited = new Set();
    for (var x = 0; x < level.width; x++) {
        for (var y = 0; y < level.height; y++) {
            let bk = world[x][y];
            if (bk.type !== 0 && !visited.has(bk) && bk.connected !== undefined) {
                let connected = getBkConnections(level, bk);
                for (let connectedBk of connected) {
                    if (connected.size > 1) {
                        connectedBk.connected = connected;
                    } else {
                        connectedBk.connected = undefined;
                    }
                    visited.add(connectedBk);
                }
            }
        }
    }
}

function checkVictory(level) {
    for (var x = 0; x < level.width; x++) {
        for (var y = 0; y < level.height; y++) {
            if (level.world[x][y].type >= 2) {
                return false;
            }
        }
    }
    
    function drawVictoryScreen() {
        ctx.fillStyle = bktypes[0].col;
        ctx.rect(0, 0, width, height);
        ctx.fill();
        
        ctx.fillStyle = "white";
        ctx.font = "24px mono";
        ctx.fillText("Level Cleared!", 350, 300);
    }
    
    setTimeout(drawVictoryScreen, 600);
    
    return true;
}

function animateUpdate(level) {
    var interval = undefined;
    var fuse = 0;
    function timeStep() {
        if (fuse > 0) {
            fuse--;
        } else {
            drawWorld(level);
            if (blockfall(level)) {         // side effects!
                // pass
            } else if (clearRows(level)) {  // side effects!
                fuse = 5;
            } else {
                window.clearInterval(interval);
                if (!checkVictory(level)) { // stop accepting inputs after level is cleared
                    level.keySemaphore--;
                }
                
            }
        }
    }
    interval = setInterval(timeStep, 30);
}

// global state stuffs

let g = {};

function handleKeypress(event) {
    let level = g.level;
    level.keySemaphore++;
    if (level.keySemaphore === 1) {
        if (event.code.startsWith("Key")) {
            let keyType = event.code.slice(-1);
            if (level.keypressMap[keyType] !== undefined) {
                var isRoom = true;
                for (let coords of level.keypressMap[keyType]) {
                    x = coords[0]; y = coords[1];
                    isRoom &= level.world[x][y].type === 0;
                }
                if (isRoom) {
                    let connected = new Set();
                    for (let coords of level.keypressMap[keyType]) {
                        x = coords[0]; y = coords[1];
                        level.world[x][y].type = 3 + level.colorCounter;
                        level.world[x][y].connected = connected;
                        connected.add(level.world[x][y]);
                    }
                    level.colorCounter = (level.colorCounter + 1) % 41;
                }
            }
            updateConnections(level);
            animateUpdate(level);
        } else if (event.code === "Digit0") {
            main(g.levelfn); // reset the current level
        } else {
            level.keySemaphore--;
        }
    } else {
        level.keySemaphore--;
    }
}
document.addEventListener("keypress", handleKeypress);

function main(levelfn) {
    document.getElementById("current-level-name").textContent = levelfn.name;
    let level = levelfn();
    levelToWorld(level);
    g.level = level;
    g.levelfn = levelfn;
    drawWorld(level);
}


main(tutorial1);



