export class RingBuffer<T> {
	private buf: (T | undefined)[];
	private head = 0;
	private _size = 0;

	constructor(public readonly capacity: number) {
		this.buf = new Array(capacity);
	}

	push(item: T) {
		this.buf[this.head] = item;
		this.head = (this.head + 1) % this.capacity;
		if (this._size < this.capacity) this._size++;
	}

	get size() {
		return this._size;
	}

	toArray(): T[] {
		const out: T[] = [];
		const start = this._size < this.capacity ? 0 : this.head;
		for (let i = 0; i < this._size; i++) {
			out.push(this.buf[(start + i) % this.capacity] as T);
		}
		return out;
	}

	latest(): T | undefined {
		if (this._size === 0) return undefined;
		const idx = (this.head - 1 + this.capacity) % this.capacity;
		return this.buf[idx];
	}
}
