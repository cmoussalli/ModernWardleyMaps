/**
 * Modern Wardley Maps - A JavaScript library for rendering and editing Wardley Maps
 * @version 1.0.0
 */

// Store all viewer instances
const wardleyViewers = new Map();

/**
 * WardleyMapParser - Parses Wardley Map script syntax
 */
class WardleyMapParser {
    parse(script, coordinateSystem = 'xy') {
        const map = {
            title: '',
            components: [],
            anchors: [],
            links: [],
            evolutions: [],
            annotations: [],
            notes: []
        };

        const lines = script.split('\n');

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            if (trimmed.startsWith('title ')) {
                map.title = trimmed.substring(6).trim();
            }
            else if (trimmed.startsWith('anchor ')) {
                const match = trimmed.match(/anchor\s+(.+?)\s*\[([0-9.]+),\s*([0-9.]+)\]/);
                if (match) {
                    const val1 = parseFloat(match[2]);
                    const val2 = parseFloat(match[3]);
                    map.anchors.push({
                        name: match[1].trim(),
                        x: coordinateSystem === 'yx' ? val2 : val1,
                        y: coordinateSystem === 'yx' ? val1 : val2
                    });
                }
            }
            else if (trimmed.startsWith('component ')) {
                const match = trimmed.match(/component\s+(.+?)\s*\[([0-9.]+),\s*([0-9.]+)\]/);
                if (match) {
                    const val1 = parseFloat(match[2]);
                    const val2 = parseFloat(match[3]);
                    map.components.push({
                        name: match[1].trim(),
                        x: coordinateSystem === 'yx' ? val2 : val1,
                        y: coordinateSystem === 'yx' ? val1 : val2
                    });
                }
            }
            else if (trimmed.includes('->')) {
                const parts = trimmed.split('->').map(p => p.trim());
                if (parts.length === 2) {
                    map.links.push({
                        from: parts[0],
                        to: parts[1].split(';')[0].trim()
                    });
                }
            }
            else if (trimmed.startsWith('evolve ')) {
                const match = trimmed.match(/evolve\s+(.+?)\s+([0-9.]+)/);
                if (match) {
                    map.evolutions.push({
                        component: match[1].trim(),
                        to: parseFloat(match[2])
                    });
                }
            }
            else if (trimmed.startsWith('note ')) {
                const match = trimmed.match(/note\s+(.+?)\s*\[([0-9.]+),\s*([0-9.]+)\]/);
                if (match) {
                    const val1 = parseFloat(match[2]);
                    const val2 = parseFloat(match[3]);
                    map.notes.push({
                        text: match[1].trim(),
                        x: coordinateSystem === 'yx' ? val2 : val1,
                        y: coordinateSystem === 'yx' ? val1 : val2
                    });
                }
            }
        }

        return map;
    }
}

/**
 * WardleyMapRenderer - Renders Wardley Maps to canvas
 */
class WardleyMapRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.margin = 80;
        this.width = canvas.width - 2 * this.margin;
        this.height = canvas.height - 2 * this.margin;
        this.positions = new Map();
    }

    render(map, highlightItem, highlightEvolution) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.positions.clear();

        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.drawGrid();
        this.drawAxes();

        if (map.title) {
            this.ctx.font = 'bold 24px sans-serif';
            this.ctx.fillStyle = '#333';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(map.title, this.canvas.width / 2, 40);
        }

        map.components.forEach(comp => {
            const x = this.margin + comp.x * this.width;
            const y = this.margin + (1 - comp.y) * this.height;
            this.positions.set(comp.name, { x, y, type: 'component', data: comp });
        });

        map.anchors.forEach(anchor => {
            const x = this.margin + anchor.x * this.width;
            const y = this.margin + (1 - anchor.y) * this.height;
            this.positions.set(anchor.name, { x, y, type: 'anchor', data: anchor });
        });

        map.links.forEach(link => {
            const from = this.positions.get(link.from);
            const to = this.positions.get(link.to);
            if (from && to) {
                this.drawLink(from.x, from.y, to.x, to.y);
            }
        });

        if (map.evolutions && map.evolutions.length > 0) {
            map.evolutions.forEach(evo => {
                const comp = map.components.find(c => c.name === evo.component);
                if (comp) {
                    const startX = this.margin + comp.x * this.width;
                    const startY = this.margin + (1 - comp.y) * this.height;
                    const endX = this.margin + evo.to * this.width;
                    const endY = startY;
                    const isHighlighted = highlightEvolution && highlightEvolution.component === evo.component;
                    this.drawEvolution(startX, startY, endX, endY, isHighlighted);
                }
            });
        }

        map.components.forEach(comp => {
            const x = this.margin + comp.x * this.width;
            const y = this.margin + (1 - comp.y) * this.height;
            const isHighlighted = highlightItem && highlightItem.name === comp.name;
            this.drawComponentCircle(x, y, false, isHighlighted);
        });

        map.anchors.forEach(anchor => {
            const x = this.margin + anchor.x * this.width;
            const y = this.margin + (1 - anchor.y) * this.height;
            const isHighlighted = highlightItem && highlightItem.name === anchor.name;
            this.drawComponentCircle(x, y, true, isHighlighted);
        });

        map.components.forEach(comp => {
            const x = this.margin + comp.x * this.width;
            const y = this.margin + (1 - comp.y) * this.height;
            const isHighlighted = highlightItem && highlightItem.name === comp.name;
            this.drawComponentLabel(comp.name, x, y, isHighlighted);
        });

        map.anchors.forEach(anchor => {
            const x = this.margin + anchor.x * this.width;
            const y = this.margin + (1 - anchor.y) * this.height;
            const isHighlighted = highlightItem && highlightItem.name === anchor.name;
            this.drawComponentLabel(anchor.name, x, y, isHighlighted);
        });

        if (map.notes && map.notes.length > 0) {
            map.notes.forEach(note => {
                const x = this.margin + note.x * this.width;
                const y = this.margin + (1 - note.y) * this.height;
                this.drawNote(note.text, x, y);
            });
        }
    }

    drawGrid() {
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(this.margin, this.margin, this.width, this.height);

        this.ctx.strokeStyle = '#999';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([5, 5]);

        const dividers = [0.25, 0.5, 0.75];
        dividers.forEach(pos => {
            const x = this.margin + pos * this.width;
            this.ctx.beginPath();
            this.ctx.moveTo(x, this.margin);
            this.ctx.lineTo(x, this.margin + this.height);
            this.ctx.stroke();
        });

        this.ctx.setLineDash([]);
    }

    drawAxes() {
        this.ctx.font = '12px sans-serif';
        this.ctx.fillStyle = '#666';
        this.ctx.textAlign = 'center';

        const xLabels = ['Genesis', 'Custom', 'Product', 'Commodity'];
        const xPositions = [0.1, 0.35, 0.65, 0.9];
        xLabels.forEach((label, i) => {
            const x = this.margin + xPositions[i] * this.width;
            this.ctx.fillText(label, x, this.canvas.height - 40);
        });

        this.ctx.save();
        this.ctx.translate(30, this.canvas.height / 2);
        this.ctx.rotate(-Math.PI / 2);
        this.ctx.fillText('Value Chain', 0, 0);
        this.ctx.restore();

        this.ctx.textAlign = 'right';
        this.ctx.fillText('Visible', this.margin - 10, this.margin + 10);
        this.ctx.fillText('Invisible', this.margin - 10, this.margin + this.height - 5);
    }

    drawComponentCircle(x, y, isAnchor, isHighlighted) {
        this.ctx.beginPath();
        this.ctx.arc(x, y, isHighlighted ? 10 : 8, 0, 2 * Math.PI);
        this.ctx.fillStyle = isAnchor ? '#ff6b6b' : '#4ecdc4';
        this.ctx.fill();
        this.ctx.strokeStyle = isHighlighted ? '#000' : (isAnchor ? '#c92a2a' : '#0c9488');
        this.ctx.lineWidth = isHighlighted ? 3 : 2;
        this.ctx.stroke();
    }

    drawComponentLabel(name, x, y, isHighlighted) {
        const labelOffset = this.calculateLabelPosition(name, x, y);

        this.ctx.font = isHighlighted ? 'bold 13px sans-serif' : '13px sans-serif';
        this.ctx.fillStyle = '#333';
        this.ctx.textAlign = labelOffset.align;
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(name, x + labelOffset.x, y + labelOffset.y);
    }

    calculateLabelPosition(name, x, y) {
        this.ctx.font = '13px sans-serif';
        const metrics = this.ctx.measureText(name);
        const labelWidth = metrics.width;
        const labelHeight = 16;

        const positions = [
            { x: 12, y: 0, align: 'left', score: 0 },
            { x: -12, y: 0, align: 'right', score: 0 },
            { x: 0, y: -12, align: 'center', score: 0 },
            { x: 0, y: 12, align: 'center', score: 0 }
        ];

        for (const pos of positions) {
            let labelLeft, labelRight, labelTop, labelBottom;

            if (pos.align === 'left') {
                labelLeft = x + pos.x;
                labelRight = labelLeft + labelWidth;
            } else if (pos.align === 'right') {
                labelRight = x + pos.x;
                labelLeft = labelRight - labelWidth;
            } else {
                labelLeft = x - labelWidth / 2;
                labelRight = x + labelWidth / 2;
            }

            labelTop = y + pos.y - labelHeight / 2;
            labelBottom = y + pos.y + labelHeight / 2;

            if (labelLeft >= this.margin &&
                labelRight <= this.margin + this.width &&
                labelTop >= this.margin &&
                labelBottom <= this.margin + this.height) {
                return pos;
            }
        }

        return positions[0];
    }

    drawLink(fromX, fromY, toX, toY) {
        this.ctx.beginPath();
        this.ctx.moveTo(fromX, fromY);
        this.ctx.lineTo(toX, toY);
        this.ctx.strokeStyle = '#999';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        const angle = Math.atan2(toY - fromY, toX - fromX);
        const arrowLength = 10;
        this.ctx.beginPath();
        this.ctx.moveTo(toX, toY);
        this.ctx.lineTo(
            toX - arrowLength * Math.cos(angle - Math.PI / 6),
            toY - arrowLength * Math.sin(angle - Math.PI / 6)
        );
        this.ctx.moveTo(toX, toY);
        this.ctx.lineTo(
            toX - arrowLength * Math.cos(angle + Math.PI / 6),
            toY - arrowLength * Math.sin(angle + Math.PI / 6)
        );
        this.ctx.stroke();
    }

    drawEvolution(fromX, fromY, toX, toY, isHighlighted) {
        this.ctx.beginPath();
        this.ctx.moveTo(fromX, fromY);
        this.ctx.lineTo(toX, toY);
        this.ctx.strokeStyle = isHighlighted ? '#ff3333' : '#ff6b6b';
        this.ctx.lineWidth = isHighlighted ? 3 : 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.stroke();
        this.ctx.setLineDash([]);

        const angle = Math.atan2(toY - fromY, toX - fromX);
        const arrowLength = 10;
        this.ctx.beginPath();
        this.ctx.moveTo(toX, toY);
        this.ctx.lineTo(
            toX - arrowLength * Math.cos(angle - Math.PI / 6),
            toY - arrowLength * Math.sin(angle - Math.PI / 6)
        );
        this.ctx.moveTo(toX, toY);
        this.ctx.lineTo(
            toX - arrowLength * Math.cos(angle + Math.PI / 6),
            toY - arrowLength * Math.sin(angle + Math.PI / 6)
        );
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.arc(toX, toY, isHighlighted ? 7 : 5, 0, 2 * Math.PI);
        this.ctx.fillStyle = isHighlighted ? '#ff3333' : '#ff6b6b';
        this.ctx.fill();
        this.ctx.strokeStyle = isHighlighted ? '#000' : '#c92a2a';
        this.ctx.lineWidth = isHighlighted ? 2 : 1;
        this.ctx.stroke();
    }

    drawNote(text, x, y) {
        this.ctx.font = 'italic 12px sans-serif';
        this.ctx.fillStyle = '#666';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(text, x, y);
    }

    getItemAtPosition(x, y) {
        const hitRadius = 12;
        for (const entry of this.positions) {
            const pos = entry[1];
            const dx = x - pos.x;
            const dy = y - pos.y;
            if (Math.sqrt(dx * dx + dy * dy) <= hitRadius) {
                return pos;
            }
        }
        return null;
    }

    getEvolutionAtPosition(x, y, map) {
        if (!map || !map.evolutions) return null;

        const hitRadius = 10;
        for (const evo of map.evolutions) {
            const comp = map.components.find(c => c.name === evo.component);
            if (comp) {
                const endX = this.margin + evo.to * this.width;
                const endY = this.margin + (1 - comp.y) * this.height;
                const dx = x - endX;
                const dy = y - endY;
                if (Math.sqrt(dx * dx + dy * dy) <= hitRadius) {
                    return { evolution: evo, component: comp };
                }
            }
        }
        return null;
    }

    canvasToMapCoords(canvasX, canvasY) {
        const x = Math.max(0, Math.min(1, (canvasX - this.margin) / this.width));
        const y = Math.max(0, Math.min(1, 1 - (canvasY - this.margin) / this.height));
        return { x, y };
    }
}

/**
 * WardleyMapViewer - Main class for managing Wardley Map instances
 */
class WardleyMapViewer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            throw new Error(`Canvas with id "${canvasId}" not found`);
        }

        this.canvasId = canvasId;
        this.ctx = this.canvas.getContext('2d');
        this.canvasContainer = this.canvas.parentElement;
        this.errorDiv = this.canvasContainer.querySelector('.error-message');

        // Determine the textarea ID based on canvas ID
        const textareaId = canvasId === 'map-canvas-1' ? 'script1' : 'script2';
        this.scriptTextarea = document.getElementById(textareaId);

        this.currentMap = null;
        this.currentScript = null;
        this.coordinateSystem = 'xy';
        this.mode = 'viewer';
        this.draggedItem = null;
        this.draggedEvolution = null;
        this.isDragging = false;
        this.isDraggingEvolution = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;

        this.parser = new WardleyMapParser();
        this.renderer = new WardleyMapRenderer(this.canvas);

        this.init();
    }

    init() {
        this.resizeCanvas();

        this.resizeObserver = new ResizeObserver(() => {
            this.resizeCanvas();
        });
        this.resizeObserver.observe(this.canvasContainer);

        window.addEventListener('resize', () => {
            this.resizeCanvas();
        });

        // Setup mouse event handlers for editor mode
        this.setupMouseHandlers();

        // Initial render (shows empty state)
        this.renderMap();
    }

    resizeCanvas() {
        const containerWidth = this.canvasContainer.clientWidth - 40;
        const aspectRatio = 2 / 3;
        this.canvas.width = Math.max(600, containerWidth);
        this.canvas.height = Math.round(this.canvas.width * aspectRatio);
        this.renderer.width = this.canvas.width - 2 * this.renderer.margin;
        this.renderer.height = this.canvas.height - 2 * this.renderer.margin;

        if (this.currentMap) {
            this.renderMap();
        }
    }

    renderMap() {
        try {
            if (!this.currentMap) {
                if (this.errorDiv) {
                    this.errorDiv.textContent = 'No map loaded. Click the load button to render a Wardley Map.';
                    this.errorDiv.style.display = 'block';
                }
                return;
            }

            this.renderer.render(this.currentMap, this.draggedItem, this.draggedEvolution);
            if (this.errorDiv) {
                this.errorDiv.style.display = 'none';
            }
        } catch (error) {
            if (this.errorDiv) {
                this.errorDiv.textContent = 'Error: ' + error.message;
                this.errorDiv.style.display = 'block';
            }
        }
    }

    loadScript(script, coordinateSystem = 'xy', mode = 'viewer') {
        try {
            this.currentScript = script;
            this.coordinateSystem = coordinateSystem;
            this.mode = mode;
            this.currentMap = this.parser.parse(script, coordinateSystem);
            this.renderMap();

            // Update the textarea with the initial script
            if (this.scriptTextarea) {
                this.scriptTextarea.value = this.currentScript;
            }
        } catch (error) {
            if (this.errorDiv) {
                this.errorDiv.textContent = 'Error parsing script: ' + error.message;
                this.errorDiv.style.display = 'block';
            }
        }
    }

    exportImage(filename = 'wardley-map.png') {
        if (!this.currentMap) {
            alert('No map to export. Please load a script first.');
            return;
        }

        const link = document.createElement('a');
        link.download = filename;
        link.href = this.canvas.toDataURL();
        link.click();
    }

    setupMouseHandlers() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('mouseleave', (e) => this.handleMouseLeave(e));
    }

    handleMouseDown(e) {
        if (!this.currentMap || this.mode !== 'editor') return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const evolution = this.renderer.getEvolutionAtPosition(x, y, this.currentMap);
        if (evolution) {
            this.isDraggingEvolution = true;
            this.draggedEvolution = evolution.evolution;
            const endX = this.renderer.margin + evolution.evolution.to * this.renderer.width;
            this.dragOffsetX = x - endX;
            this.canvas.classList.add('dragging');
            return;
        }

        const item = this.renderer.getItemAtPosition(x, y);
        if (item) {
            this.isDragging = true;
            this.draggedItem = item.data;
            this.dragOffsetX = x - item.x;
            this.dragOffsetY = y - item.y;
            this.canvas.classList.add('dragging');
        }
    }

    handleMouseMove(e) {
        if (!this.currentMap) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (this.mode === 'editor') {
            if (this.isDraggingEvolution && this.draggedEvolution) {
                const newCanvasX = x - this.dragOffsetX;
                const coords = this.renderer.canvasToMapCoords(newCanvasX, 0);
                this.draggedEvolution.to = coords.x;
                this.renderMap();
            } else if (this.isDragging && this.draggedItem) {
                const newCanvasX = x - this.dragOffsetX;
                const newCanvasY = y - this.dragOffsetY;
                const coords = this.renderer.canvasToMapCoords(newCanvasX, newCanvasY);
                this.draggedItem.x = coords.x;
                this.draggedItem.y = coords.y;
                this.renderMap();
            } else {
                const evolution = this.renderer.getEvolutionAtPosition(x, y, this.currentMap);
                const item = this.renderer.getItemAtPosition(x, y);
                this.canvas.style.cursor = (evolution || item) ? 'grab' : 'default';
            }
        }
    }

    handleMouseUp(e) {
        if (!this.currentMap || this.mode !== 'editor') return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;

        if (this.isDraggingEvolution && this.draggedEvolution) {
            const newCanvasX = x - this.dragOffsetX;
            const coords = this.renderer.canvasToMapCoords(newCanvasX, 0);
            const componentName = this.draggedEvolution.component;
            this.isDraggingEvolution = false;
            this.draggedEvolution = null;
            this.canvas.classList.remove('dragging');
            this.updateEvolutionCoordinates(componentName, coords.x);
        } else if (this.isDragging && this.draggedItem) {
            const y = e.clientY - rect.top;
            const newCanvasX = x - this.dragOffsetX;
            const newCanvasY = y - this.dragOffsetY;
            const coords = this.renderer.canvasToMapCoords(newCanvasX, newCanvasY);
            const type = this.currentMap.anchors.find(a => a.name === this.draggedItem.name) ? 'anchor' : 'component';
            const itemName = this.draggedItem.name;
            this.isDragging = false;
            this.draggedItem = null;
            this.canvas.classList.remove('dragging');
            this.updateScriptCoordinates(itemName, type, coords.x, coords.y);
        }
    }

    handleMouseLeave() {
        if (this.mode !== 'editor') return;

        if (this.isDragging || this.isDraggingEvolution) {
            this.isDragging = false;
            this.isDraggingEvolution = false;
            this.draggedItem = null;
            this.draggedEvolution = null;
            this.canvas.classList.remove('dragging');
            this.currentMap = this.parser.parse(this.currentScript, this.coordinateSystem);
            this.renderMap();
        }
    }

    updateScriptCoordinates(name, type, newX, newY) {
        const lines = this.currentScript.split('\n');
        const keyword = type === 'anchor' ? 'anchor' : 'component';
        const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            const pattern = '^' + keyword + '\\s+' + escapedName + '\\s*\\[([0-9.]+),\\s*([0-9.]+)\\]';
            const regex = new RegExp(pattern);

            if (regex.test(line)) {
                let replacement;
                if (this.coordinateSystem === 'yx') {
                    replacement = keyword + ' ' + name + ' [' + newY.toFixed(2) + ', ' + newX.toFixed(2) + ']';
                } else {
                    replacement = keyword + ' ' + name + ' [' + newX.toFixed(2) + ', ' + newY.toFixed(2) + ']';
                }
                lines[i] = lines[i].replace(regex, replacement);
                break;
            }
        }

        this.currentScript = lines.join('\n');
        this.currentMap = this.parser.parse(this.currentScript, this.coordinateSystem);
        this.renderMap();

        // Update the textarea with the updated script
        if (this.scriptTextarea) {
            this.scriptTextarea.value = this.currentScript;
        }
    }

    updateEvolutionCoordinates(componentName, newX) {
        const lines = this.currentScript.split('\n');
        const escapedName = componentName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            const pattern = '^evolve\\s+' + escapedName + '\\s+([0-9.]+)';
            const regex = new RegExp(pattern);

            if (regex.test(line)) {
                const replacement = 'evolve ' + componentName + ' ' + newX.toFixed(2);
                lines[i] = lines[i].replace(regex, replacement);
                break;
            }
        }

        this.currentScript = lines.join('\n');
        this.currentMap = this.parser.parse(this.currentScript, this.coordinateSystem);
        this.renderMap();

        // Update the textarea with the updated script
        if (this.scriptTextarea) {
            this.scriptTextarea.value = this.currentScript;
        }
    }
}

/**
 * Global function to initialize a viewer for a specific canvas
 * @param {string} canvasId - The ID of the canvas element
 * @returns {WardleyMapViewer} The initialized viewer instance
 */
function initWardleyViewer(canvasId) {
    if (wardleyViewers.has(canvasId)) {
        console.warn(`Viewer for canvas "${canvasId}" already initialized`);
        return wardleyViewers.get(canvasId);
    }

    const viewer = new WardleyMapViewer(canvasId);
    wardleyViewers.set(canvasId, viewer);
    return viewer;
}

/**
 * Global function to load a script into a specific canvas
 * @param {string} canvasId - The ID of the canvas element
 * @param {string} script - The Wardley Map script to load
 * @param {string} coordinateSystem - 'xy' or 'yx' coordinate system
 * @param {string} mode - 'viewer' or 'editor' mode
 */
function loadScriptToCanvas(canvasId, script, coordinateSystem = 'xy', mode = 'viewer') {
    const viewer = wardleyViewers.get(canvasId);
    if (!viewer) {
        console.error(`No viewer found for canvas "${canvasId}". Initialize it first with initWardleyViewer("${canvasId}")`);
        return;
    }
    viewer.loadScript(script, coordinateSystem, mode);
}

/**
 * Global function to export image from a specific canvas
 * @param {string} canvasId - The ID of the canvas element
 * @param {string} filename - The filename for the exported image
 */
function exportImageFromCanvas(canvasId, filename) {
    const viewer = wardleyViewers.get(canvasId);
    if (!viewer) {
        console.error(`No viewer found for canvas "${canvasId}"`);
        return;
    }
    viewer.exportImage(filename);
}

/**
 * Auto-initialize all Wardley Map viewers on the page
 * Looks for canvas elements with IDs matching the pattern or with data-wardley attribute
 * @param {Object} options - Configuration options
 * @param {string} options.canvasSelector - CSS selector to find canvas elements (default: 'canvas[id^="map-canvas"]')
 * @param {boolean} options.autoInit - Whether to auto-initialize on DOMContentLoaded (default: true)
 */
function autoInitWardleyViewers(options = {}) {
    const defaults = {
        canvasSelector: '.wardley-map, .wardley-canvas',
        autoInit: true
    };

    const config = { ...defaults, ...options };

    const initAll = () => {
        const canvases = document.querySelectorAll(config.canvasSelector);
        const initialized = [];

        canvases.forEach(canvas => {
            if (canvas.id) {
                try {
                    initWardleyViewer(canvas.id);
                    initialized.push(canvas.id);
                } catch (error) {
                    console.error(`Failed to initialize Wardley viewer for canvas "${canvas.id}":`, error);
                }
            } else {
                console.warn('Canvas element found without an ID. Skipping initialization.', canvas);
            }
        });

        if (initialized.length > 0) {
            console.log(`Wardley Maps: Initialized ${initialized.length} viewer(s): ${initialized.join(', ')}`);
        }

        return initialized;
    };

    if (config.autoInit) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initAll);
        } else {
            // DOM is already loaded
            initAll();
        }
    }

    return { initAll };
}

// Auto-initialize by default when the script loads
autoInitWardleyViewers();
