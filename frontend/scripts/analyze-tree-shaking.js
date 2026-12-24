#!/usr/bin/env node

/**
 * Tree-Shaking Analyzer
 * Verifies that unused code is being eliminated from bundles
 */

const fs = require('fs')
const path = require('path')

const BUILD_DIR = path.join(__dirname, '../.next')
const NODE_MODULES = path.join(__dirname, '../node_modules')

// Packages that should be tree-shaken
const TREE_SHAKEABLE_PACKAGES = [
  '@heroicons/react',
  '@headlessui/react',
  'lucide-react',
  'recharts',
  'wagmi',
  'viem',
]

// Check if a package is properly tree-shaken
function analyzeTreeShaking() {
  console.log('🌳 Analyzing tree-shaking...\n')

  if (!fs.existsSync(BUILD_DIR)) {
    console.error('❌ Build directory not found. Run "npm run build" first.')
    process.exit(1)
  }

  // Find all JS bundles
  const bundleFiles = []
  function findBundles(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        findBundles(fullPath)
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        bundleFiles.push(fullPath)
      }
    }
  }

  findBundles(path.join(BUILD_DIR, 'static'))

  console.log('Checking for tree-shaking issues:\n')
  console.log('─'.repeat(80))

  let issuesFound = false

  for (const bundleFile of bundleFiles) {
    const content = fs.readFileSync(bundleFile, 'utf8')
    const relativePath = path.relative(BUILD_DIR, bundleFile)

    for (const pkg of TREE_SHAKEABLE_PACKAGES) {
      // Check for full package imports (bad)
      const fullImportRegex = new RegExp(`require\\(['"]${pkg.replace('/', '\\/')}['"]\\)`, 'g')
      const fullImports = content.match(fullImportRegex)

      if (fullImports && fullImports.length > 0) {
        console.log(`⚠️  ${relativePath}`)
        console.log(`   Found full import of ${pkg} (${fullImports.length} occurrences)`)
        console.log(`   Consider using named imports instead`)
        issuesFound = true
      }

      // Check for barrel file imports (bad for tree-shaking)
      const barrelImportRegex = new RegExp(`require\\(['"]${pkg.replace('/', '\\/')}\\/index['"]\\)`, 'g')
      const barrelImports = content.match(barrelImportRegex)

      if (barrelImports && barrelImports.length > 0) {
        console.log(`⚠️  ${relativePath}`)
        console.log(`   Found barrel file import of ${pkg}`)
        console.log(`   Consider importing from specific files`)
        issuesFound = true
      }
    }
  }

  console.log('─'.repeat(80))

  if (!issuesFound) {
    console.log('\n✅ No tree-shaking issues detected!')
    console.log('\nTips for better tree-shaking:')
    console.log('  • Use named imports: import { Icon } from "package"')
    console.log('  • Avoid barrel file imports: import from "package/index"')
    console.log('  • Use dynamic imports for large dependencies')
    console.log('  • Check package.json "sideEffects" field')
  } else {
    console.log('\n⚠️  Tree-shaking issues detected!')
    console.log('Review the warnings above and optimize imports.')
  }

  process.exit(issuesFound ? 1 : 0)
}

analyzeTreeShaking()


