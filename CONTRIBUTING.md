# Contributing to AI Business Automation Blueprint

First off, thanks for taking the time to contribute! 🎉

The following is a set of guidelines for contributing to this project. These are mostly guidelines, not rules. Use your best judgment, and feel free to propose changes to this document in a pull request.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Pull Request Process](#pull-request-process)
- [Style Guide](#style-guide)

## Code of Conduct

This project adheres to a [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## How Can I Contribute?

### 🐛 Reporting Bugs

Before creating bug reports, please check existing issues. When creating a bug report, include as many details as possible using our [bug report template](.github/ISSUE_TEMPLATE/bug_report.md).

### ✨ Suggesting Features

Feature suggestions are tracked as GitHub issues. Use our [feature request template](.github/ISSUE_TEMPLATE/feature_request.md).

### 📖 Improving Documentation

Documentation improvements are always welcome! This includes:
- Fixing typos or unclear instructions
- Adding new guides or tutorials
- Improving code examples
- Translating documentation

### 🔌 Adding Workflow Templates

We love new workflow templates! When adding a workflow:

1. Follow the [workflow JSON schema](templates/workflow-template.json)
2. Include clear trigger, condition, and action definitions
3. Add a description and use case
4. Test the workflow before submitting

### 💻 Code Contributions

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Development Setup

```bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/ai-business-automation-blueprint.git
cd ai-business-automation-blueprint

# Install dependencies
npm install

# Copy environment variables
cp templates/env.example .env.local

# Start development server
npm run dev
```

## Pull Request Process

1. Update the README.md or docs with details of changes, if applicable
2. Update the CHANGELOG.md with a note about your change
3. Ensure your code follows the project's style guide
4. Your PR will be reviewed by maintainers

## Style Guide

### TypeScript
- Use TypeScript for all new code
- Prefer interfaces over types
- Use functional components
- Use descriptive variable names

### Git Commits
- Use present tense ("Add feature" not "Added feature")
- Use imperative mood ("Move cursor to..." not "Moves cursor to...")
- Limit first line to 72 characters

### Documentation
- Use Markdown for all documentation
- Include code examples where possible
- Keep language clear and concise

---

Thank you for contributing! 🙌

*— The Venius Team*
