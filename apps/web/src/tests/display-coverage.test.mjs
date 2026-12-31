import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import messages from '../lib/messages.json' with {type:'json'};

test('literal copy calls, symptom examples and expense categories have both translations', () => {
  const root = new URL('../',import.meta.url);
  const labels = new Set();
  for (const path of readdirSync(root,{recursive:true})) {
    if (!/\.tsx?$/.test(path) || path.startsWith('tests/')) continue;
    const source = ts.createSourceFile(path,readFileSync(new URL(path,root),'utf8'),ts.ScriptTarget.Latest);
    function add(node) {
      if (ts.isStringLiteralLike(node)) labels.add(node.text);
      if (ts.isConditionalExpression(node)) {
        // Inline language switches already supply the translated branch.
        if (!/^language\s*===\s*['"](om|am)['"]$/.test(node.condition.getText(source))) add(node.whenTrue);
        add(node.whenFalse);
      }
    }
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
          node.expression.text === 'copy' && node.arguments.length) add(node.arguments[0]);
      if (path.endsWith('gebere-vision-ai/page.tsx') && ts.isPropertyAssignment(node) &&
          ['label','symptoms','crop'].includes(node.name.getText(source))) add(node.initializer);
      ts.forEachChild(node,visit);
    }
    visit(source);
  }
  const finance=readFileSync(new URL('../../../../packages/shared/src/utils/finance.ts',import.meta.url),'utf8');
  for (const [,value] of finance.split('EXPENSE_CATEGORY_LABELS:')[1].split('};')[0].matchAll(/: '([^']+)'/g)) labels.add(value);
  const missing=[...labels].filter(key=>/[A-Za-z]/.test(key) && (!messages[key]?.[0]?.trim() || !messages[key]?.[1]?.trim()));
  assert.deepEqual(missing,[]);
  assert.ok(labels.size>300);
});

test('review numbers distinguish similar cases and never display a receipt', async () => {
  const {reviewNumber}=await import('../lib/diagnosis-flow.ts');
  const id='123abcd9-0102-4567-89ab-0123456789ab';
  assert.equal(reviewNumber(id),'123ABCD9-0102');
  assert.notEqual(reviewNumber(id),reviewNumber(id.replace('0102','4321')));
  assert.equal(reviewNumber(id+'.private-receipt'),'—');
});
