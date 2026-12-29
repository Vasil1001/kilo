import {
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface UseSortableListOptions<T> {
  items: T[];
  getKey: (item: T) => string;
  enabled: boolean;
  onCommitOrder: (orderedKeys: string[]) => void;
}

interface DragSession {
  key: string;
  pointerId: number;
  startClientY: number;
  currentOffsetY: number;
  itemHeight: number;
  order: string[];
}

const SPRING_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useSortableList<T>({
  items,
  getKey,
  enabled,
  onCommitOrder,
}: UseSortableListOptions<T>) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [draftKeys, setDraftKeys] = useState<string[] | null>(null);

  const nodeMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const dragRef = useRef<DragSession | null>(null);

  const itemsSignature = useMemo(() => items.map(getKey).join('|'), [items, getKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset preview when server/cache order changes
  useEffect(() => {
    if (!dragRef.current) setDraftKeys(null);
  }, [itemsSignature, enabled]);

  const orderedItems = useMemo(() => {
    if (!draftKeys) return items;
    const byKey = new Map(items.map((item) => [getKey(item), item]));
    const mapped = draftKeys
      .map((key) => byKey.get(key))
      .filter((item): item is T => item !== undefined);
    return mapped.length === items.length ? mapped : items;
  }, [draftKeys, items, getKey]);

  const orderSignature = useMemo(() => orderedItems.map(getKey).join('|'), [orderedItems, getKey]);

  const snapshotPositions = useCallback(() => {
    const tops = new Map<string, number>();
    for (const [key, node] of nodeMapRef.current.entries()) {
      tops.set(key, node.getBoundingClientRect().top);
    }
    prevTopsRef.current = tops;
  }, []);

  const registerItem = useCallback(
    (key: string) => (node: HTMLElement | null) => {
      if (node) nodeMapRef.current.set(key, node);
      else nodeMapRef.current.delete(key);
    },
    [],
  );

  // FLIP animation: smoothly slide displaced items on both drag-swap and Up/Down arrow moves
  // biome-ignore lint/correctness/useExhaustiveDependencies: orderSignature triggers layout animation when order changes
  useLayoutEffect(() => {
    const prevTops = prevTopsRef.current;
    prevTopsRef.current = new Map();
    if (prevTops.size === 0 || prefersReducedMotion()) return;

    const draggedKey = dragRef.current?.key ?? null;
    for (const [key, node] of nodeMapRef.current.entries()) {
      if (key === draggedKey) continue;
      const prevTop = prevTops.get(key);
      if (prevTop === undefined) continue;
      const deltaY = prevTop - node.getBoundingClientRect().top;
      if (Math.abs(deltaY) > 0.5 && typeof node.animate === 'function') {
        node.animate(
          [{ transform: `translate3d(0, ${deltaY}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration: 220, easing: SPRING_EASING },
        );
      }
    }
  }, [orderSignature]);

  const moveIndex = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (toIndex < 0 || toIndex >= orderedItems.length || fromIndex === toIndex) return;
      snapshotPositions();
      const keys = orderedItems.map(getKey);
      const [moved] = keys.splice(fromIndex, 1);
      if (!moved) return;
      keys.splice(toIndex, 0, moved);
      setDraftKeys(keys);
      onCommitOrder(keys);
    },
    [orderedItems, getKey, snapshotPositions, onCommitOrder],
  );

  const handlePointerDown = useCallback(
    (key: string, event: PointerEvent<HTMLElement>) => {
      if (!enabled || event.button !== 0) return;
      if ((event.target as HTMLElement | null)?.closest('button, a, input')) return;
      const node = nodeMapRef.current.get(key);
      if (!node) return;

      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }

      const initialOrder = items.map(getKey);
      dragRef.current = {
        key,
        pointerId: event.pointerId,
        startClientY: event.clientY,
        currentOffsetY: 0,
        itemHeight: node.getBoundingClientRect().height,
        order: initialOrder,
      };
      setActiveKey(key);
      setDragOffsetY(0);
      setDraftKeys(initialOrder);
    },
    [enabled, items, getKey],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== event.pointerId) return;
      const draggedNode = nodeMapRef.current.get(session.key);
      if (!draggedNode) return;

      let offsetY = event.clientY - session.startClientY;
      const draggedRect = draggedNode.getBoundingClientRect();
      const naturalTop =
        draggedRect.top + (draggedRect.height - session.itemHeight) / 2 - session.currentOffsetY;
      const visualCenterY = naturalTop + offsetY + session.itemHeight / 2;

      const curIdx = session.order.indexOf(session.key);
      const prevNode = curIdx > 0 ? nodeMapRef.current.get(session.order[curIdx - 1] ?? '') : null;
      const nextNode =
        curIdx < session.order.length - 1
          ? nodeMapRef.current.get(session.order[curIdx + 1] ?? '')
          : null;

      let nextIdx = curIdx;
      if (prevNode) {
        const r = prevNode.getBoundingClientRect();
        if (visualCenterY < r.top + r.height / 2) nextIdx = curIdx - 1;
      }
      if (nextIdx === curIdx && nextNode) {
        const r = nextNode.getBoundingClientRect();
        if (visualCenterY > r.top + r.height / 2) nextIdx = curIdx + 1;
      }

      if (nextIdx !== curIdx) {
        const targetNode = nodeMapRef.current.get(session.order[nextIdx] ?? '');
        if (targetNode) {
          const targetRect = targetNode.getBoundingClientRect();
          const strideShift =
            nextIdx > curIdx
              ? targetRect.bottom - (naturalTop + session.itemHeight)
              : targetRect.top - naturalTop;
          snapshotPositions();
          const updated = session.order.slice();
          updated.splice(curIdx, 1);
          updated.splice(nextIdx, 0, session.key);
          session.order = updated;
          session.startClientY += strideShift;
          offsetY = event.clientY - session.startClientY;
          setDraftKeys(updated);
        }
      }

      session.currentOffsetY = offsetY;
      setDragOffsetY(offsetY);
    },
    [snapshotPositions],
  );

  const finishDrag = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== event.pointerId) return;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      const { order: finalOrder, currentOffsetY: dropOffsetY, key } = session;
      const droppedNode = nodeMapRef.current.get(key);
      const initialKeys = items.map(getKey);
      const changed = finalOrder.some((k, idx) => k !== initialKeys[idx]);

      dragRef.current = null;
      setActiveKey(null);
      setDragOffsetY(0);

      if (
        droppedNode &&
        Math.abs(dropOffsetY) > 1 &&
        !prefersReducedMotion() &&
        typeof droppedNode.animate === 'function'
      ) {
        droppedNode.animate(
          [
            { transform: `translate3d(0, ${dropOffsetY}px, 0) scale(1.02)` },
            { transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: 180, easing: SPRING_EASING },
        );
      }

      if (changed) onCommitOrder(finalOrder);
      else setDraftKeys(null);
    },
    [items, getKey, onCommitOrder],
  );

  return {
    orderedItems,
    activeKey,
    dragOffsetY,
    registerItem,
    moveIndex,
    handlePointerDown,
    handlePointerMove,
    finishDrag,
  };
}
