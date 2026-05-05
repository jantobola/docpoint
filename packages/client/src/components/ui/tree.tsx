import {
  createContext,
  useContext,
  type CSSProperties,
  type HTMLAttributes,
  type ButtonHTMLAttributes,
} from 'react';
import type { ItemInstance } from '@headless-tree/core';
import { cn } from '@/lib/utils';

interface TreeContextValue<T = any> {
  indent: number;
  currentItem?: ItemInstance<T>;
  tree?: any;
}

const TreeContext = createContext<TreeContextValue>({ indent: 20 });

function useTreeContext<T = any>() {
  return useContext(TreeContext) as TreeContextValue<T>;
}

interface TreeProps extends HTMLAttributes<HTMLDivElement> {
  indent?: number;
  tree?: any;
}

function Tree({ indent = 20, tree, className, ...props }: TreeProps) {
  const containerProps = tree?.getContainerProps?.() ?? {};
  const { style: containerStyle, ...containerRest } = containerProps;
  const { style: propStyle, ...rest } = props;

  return (
    <TreeContext.Provider value={{ indent, tree }}>
      <div
        data-slot="tree"
        style={
          {
            ...propStyle,
            ...containerStyle,
            '--tree-indent': `${indent}px`,
          } as CSSProperties
        }
        className={cn('flex flex-col', className)}
        {...rest}
        {...containerRest}
      />
    </TreeContext.Provider>
  );
}

interface TreeItemProps<T = any>
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  item: ItemInstance<T>;
}

function TreeItem<T = any>({
  item,
  className,
  children,
  ...props
}: TreeItemProps<T>) {
  const parentContext = useTreeContext<T>();
  const { indent } = parentContext;
  const itemProps = item.getProps?.() ?? {};
  const { style: itemStyle, ...itemRest } = itemProps;
  const { style: propStyle, ...rest } = props;

  const level = item.getItemMeta().level;

  return (
    <TreeContext.Provider value={{ ...parentContext, currentItem: item }}>
      <button
        data-slot="tree-item"
        style={
          {
            ...propStyle,
            ...itemStyle,
            paddingInlineStart: `${level * indent}px`,
          } as CSSProperties
        }
        className={cn(
          'z-10 w-full text-left outline-none select-none focus:z-20',
          className,
        )}
        data-folder={item.isFolder() || undefined}
        data-selected={item.isSelected?.() || undefined}
        data-focus={item.isFocused?.() || undefined}
        aria-expanded={item.isExpanded()}
        {...rest}
        {...itemRest}
      >
        {children}
      </button>
    </TreeContext.Provider>
  );
}

interface TreeItemLabelProps<T = any> extends HTMLAttributes<HTMLSpanElement> {
  item?: ItemInstance<T>;
}

function TreeItemLabel<T = any>({
  children,
  className,
  ...props
}: TreeItemLabelProps<T>) {
  const { currentItem: item } = useTreeContext<T>();
  if (!item) return null;

  return (
    <span
      data-slot="tree-item-label"
      className={cn(
        'flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-sm transition-colors',
        'hover:bg-accent',
        !item.isFolder() && 'pl-7',
        className,
      )}
      {...props}
    >
      {item.isFolder() && (
        <svg
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150"
          style={{
            transform: item.isExpanded() ? 'rotate(0deg)' : 'rotate(-90deg)',
          }}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      )}
      {children || item.getItemName?.()}
    </span>
  );
}

export { Tree, TreeItem, TreeItemLabel, useTreeContext };
