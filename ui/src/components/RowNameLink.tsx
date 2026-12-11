import { Text, UnstyledButton } from '@mantine/core';

import classes from './RowNameLink.module.css';

/**
 * A list row's name, which opens what the row stands for.
 *
 * The process and decision lists showed the name as plain text, and the only
 * way in was one of several coloured icons at the far end of the row.
 *
 * wrap lets a long name take two lines instead of one cut short: in a table,
 * a name that may not wrap sets its column's width and pushes the row's
 * buttons past the card's edge.
 */
export function RowNameLink({ name, onOpen, wrap = false }: { name: string; onOpen: () => void; wrap?: boolean }) {
  return (
    <UnstyledButton onClick={onOpen} className={classes.name}>
      <Text fw={700} size="sm" inherit truncate={!wrap} lineClamp={wrap ? 2 : undefined} title={name}>
        {name}
      </Text>
    </UnstyledButton>
  );
}
