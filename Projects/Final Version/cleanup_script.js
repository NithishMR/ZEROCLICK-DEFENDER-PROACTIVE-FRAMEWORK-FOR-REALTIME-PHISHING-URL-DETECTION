const fs = require('fs');
const path = require('path');

const rootDir = "c:\\Final Year Project\\Main Project\\Final Version";

const dirsToProcess = [
    'extension',
    'project',
    'zeroclick-ml-train'
];

const exclusions = [
    'extension\\onnx',
    'project\\utils\\POPULAR_DOMAINS.js',
    'zeroclick-ml-train\\file_to_arr converter\\domains_array.py',
    'zeroclick-ml-train\\risk_model_v1.pkl',
    '.git',
    'node_modules'
];

function cleanJS(code) {
    return code.replace(/(\/\*[\s\S]*?\*\/|\/\/.*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, (match, comment, string) => {
        if (string) return string;
        return '';
    });
}

function cleanPython(code) {
    // Removes # comments, preserves strings (including triple-quoted)
    return code.replace(/(#.*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|"""[\s\S]*?"""|'''[\s\S]*?''')/g, (match, comment, string) => {
        if (string) return string;
        return '';
    });
}

function cleanHTML(code) {
    return code.replace(/<!--[\s\S]*?-->/g, '');
}

function cleanCSS(code) {
    return code.replace(/\/\*[\s\S]*?\*\//g, '');
}

function processFile(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;
    let type = '';

    if (ext === '.js') {
        content = cleanJS(content);
        type = 'JS';
    } else if (ext === '.py') {
        content = cleanPython(content);
        type = 'Python';
    } else if (ext === '.html') {
        content = cleanHTML(content);
        type = 'HTML';
    } else if (ext === '.css') {
        content = cleanCSS(content);
        type = 'CSS';
    } else {
        return; 
    }

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Cleaned [${type}]: ${filePath}`);
    }
}

function traverse(dir) {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);

        let skip = false;
        for (const excl of exclusions) {

            const normPath = fullPath.split(path.sep).join('/');
            const normExcl = excl.split('\\').join('/');

            if (normPath.includes(normExcl)) {
                console.log(`Skipping: ${fullPath}`);
                skip = true;
                break;
            }
        }
        if (skip) continue;

        try {
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                traverse(fullPath);
            } else {
                processFile(fullPath);
            }
        } catch (e) {
            console.error(`Error processing ${fullPath}: ${e.message}`);
        }
    }
}

dirsToProcess.forEach(d => traverse(path.join(rootDir, d)));
