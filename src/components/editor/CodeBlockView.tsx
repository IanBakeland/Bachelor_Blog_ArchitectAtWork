import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';

const LANGUAGES = [
  ['', 'Auto'],
  ['plaintext', 'Plain text'],
  ['typescript', 'TypeScript'],
  ['javascript', 'JavaScript'],
  ['html', 'HTML'],
  ['xml', 'XML'],
  ['css', 'CSS'],
  ['scss', 'SCSS'],
  ['json', 'JSON'],
  ['bash', 'Bash'],
  ['python', 'Python'],
  ['markdown', 'Markdown'],
  ['sql', 'SQL'],
  ['yaml', 'YAML'],
] as const;

/** Code block with a language picker; highlighting comes from CodeBlockLowlight. */
export function CodeBlockView({ node, updateAttributes }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper className="code-block">
      <select
        className="code-block__lang"
        contentEditable={false}
        aria-label="Code language"
        value={String(node.attrs.language ?? '')}
        onChange={(e) => updateAttributes({ language: e.currentTarget.value || null })}
      >
        {LANGUAGES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <pre>
        <NodeViewContent<'code'> as="code" />
      </pre>
    </NodeViewWrapper>
  );
}
