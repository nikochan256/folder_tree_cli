#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { program } from 'commander';
import chalk from 'chalk';

interface TreeOptions {
  output?: string;
  maxDepth?: number;
  ignore?: string[];
  showHidden?: boolean;
}



const defaultIgnorePatterns = [
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'coverage',
  '.DS_Store',
  '.env'
];

function shouldIgnore(name: string, ignorePatterns: string[]): boolean {
  return ignorePatterns.some(pattern => {
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      return regex.test(name);
    }
    return name === pattern || name.includes(pattern);
  });
}

function generateTree(
  dirPath: string,
  prefix: string = '',
  isLast: boolean = true,
  currentDepth: number = 0,
  options: TreeOptions = {}
): string {
  const {
    maxDepth = Infinity,
    ignore = [],
    showHidden = false
  } = options;

  const ignorePatterns = [...defaultIgnorePatterns, ...ignore];
  
  if (currentDepth > maxDepth) {
    return '';
  }

  let result = '';
  const basename = path.basename(dirPath);
  
  // Skip hidden files unless showHidden is true
  if (!showHidden && basename.startsWith('.') && currentDepth > 0) {
    return '';
  }

  // Add current directory/file
  if (currentDepth === 0) {
    result += chalk.bold.blue(`${basename}/\n`);
  }

  let stats;
  try {
    stats = fs.statSync(dirPath);
  } catch (error) {
    return ''; // Skip if we can't read
  }

  if (!stats.isDirectory()) {
    return '';
  }

  // Read directory contents
  let items: string[];
  try {
    items = fs.readdirSync(dirPath);
  } catch (error) {
    return result;
  }

  // Filter out ignored patterns and hidden files
  items = items.filter(item => {
    if (!showHidden && item.startsWith('.')) return false;
    return !shouldIgnore(item, ignorePatterns);
  });

  // Sort: directories first, then files
  items.sort((a, b) => {
    const aPath = path.join(dirPath, a);
    const bPath = path.join(dirPath, b);
    const aIsDir = fs.statSync(aPath).isDirectory();
    const bIsDir = fs.statSync(bPath).isDirectory();
    
    if (aIsDir && !bIsDir) return -1;
    if (!aIsDir && bIsDir) return 1;
    return a.localeCompare(b);
  });

  items.forEach((item, index) => {
    const itemPath = path.join(dirPath, item);
    const isLastItem = index === items.length - 1;
    const connector = isLastItem ? '└── ' : '├── ';
    const extension = isLastItem ? '    ' : '│   ';
    
    let itemStats;
    try {
      itemStats = fs.statSync(itemPath);
    } catch (error) {
      return;
    }

    const isDirectory = itemStats.isDirectory();
    const displayName = isDirectory 
      ? chalk.bold.blue(`${item}/`)
      : chalk.green(item);

    result += `${prefix}${connector}${displayName}\n`;

    // Recursively process subdirectories
    if (isDirectory) {
      result += generateTree(
        itemPath,
        prefix + extension,
        isLastItem,
        currentDepth + 1,
        options
      );
    }
  });

  return result;
}

function writeTreeToFile(tree: string, outputPath: string): void {
  try {
    // Remove color codes for file output
    const plainTree = tree.replace(
      /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g,
      ''
    );



    fs.writeFileSync(outputPath, plainTree, 'utf-8');
    console.log(chalk.green(`✓ Tree structure saved to ${outputPath}`));
  } catch (error) {
    console.error(chalk.red(`Error writing to file: ${error}`));
    process.exit(1);
  }
}

// CLI Setup
program
  .name('folder-tree')
  .description('Generate a folder structure tree')
  .version('1.0.0')
  .option('-o, --output <file>', 'Output file path', 'STRUCTURE.md')
  .option('-d, --depth <number>', 'Maximum depth to traverse', parseInt)
  .option('-i, --ignore <patterns...>', 'Additional patterns to ignore')
  .option('-H, --show-hidden', 'Show hidden files and folders')
  .option('-p, --print', 'Print to console instead of file')
  .action((options) => {
    const currentDir = process.cwd();
    
    console.log(chalk.cyan(`Generating folder structure for: ${currentDir}\n`));
    
    const treeOptions: TreeOptions = {
      maxDepth: options.depth,
      ignore: options.ignore || [],
      showHidden: options.showHidden || false
    };

    const tree = generateTree(currentDir, '', true, 0, treeOptions);

    if (options.print) {
      console.log(tree);
    } else {
      const outputPath = path.isAbsolute(options.output)
        ? options.output
        : path.join(currentDir, options.output);
      
      writeTreeToFile(tree, outputPath);
    }
  });

program.parse(process.argv);