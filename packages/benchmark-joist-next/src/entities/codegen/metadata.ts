import { Column, type ColumnDescriptors, configureMetadata, DateSerde, type Entity as Entity2, EntityManager as EntityManager1, type EntityMetadata, KeySerde, PrimitiveSerde, setRuntimeConfig, SimpleFieldSerde } from "joist-orm";
import { Author } from "../Author.js";
import { Book } from "../Book.js";
import { BookReview } from "../BookReview.js";
import { Tag } from "../Tag.js";
import { authorConfig, bookConfig, bookReviewConfig, newAuthor, newBook, newBookReview, newTag, tagConfig } from "../entities.js";

setRuntimeConfig({ temporal: false });

export class EntityManager extends EntityManager1<{}, Entity, unknown> {}

export interface Entity extends Entity2 {
  id: string;
  em: EntityManager;
}

const authorMetaColumns = {
  "id": new Column("id", false, true, false, false, true, () => authorMeta, new KeySerde("a", "int")),
  "firstName": new Column("first_name", false, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "lastName": new Column("last_name", false, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "email": new Column("email", false, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "createdAt": new Column("created_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "updatedAt": new Column("updated_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
} satisfies ColumnDescriptors;
const bookMetaColumns = {
  "id": new Column("id", false, true, false, false, true, () => bookMeta, new KeySerde("b", "int")),
  "title": new Column("title", false, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "published": new Column("published", true, false, false, false, true, undefined, new DateSerde("timestamp with time zone")),
  "pages": new Column("pages", false, true, false, false, true, undefined, new PrimitiveSerde("int")),
  "createdAt": new Column("created_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "updatedAt": new Column("updated_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "authorId": new Column("author_id", false, false, false, false, true, () => authorMeta, new KeySerde("a", "int")),
} satisfies ColumnDescriptors;
const bookReviewMetaColumns = {
  "id": new Column("id", false, true, false, false, true, () => bookReviewMeta, new KeySerde("br", "int")),
  "rating": new Column("rating", false, false, false, false, true, undefined, new PrimitiveSerde("int")),
  "text": new Column("text", true, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "createdAt": new Column("created_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "updatedAt": new Column("updated_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "bookId": new Column("book_id", false, false, false, false, true, () => bookMeta, new KeySerde("b", "int")),
} satisfies ColumnDescriptors;
const tagMetaColumns = {
  "id": new Column("id", false, true, false, false, true, () => tagMeta, new KeySerde("t", "int")),
  "name": new Column("name", false, false, false, false, true, undefined, new PrimitiveSerde("text")),
  "createdAt": new Column("created_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
  "updatedAt": new Column("updated_at", false, true, false, true, true, undefined, new DateSerde("timestamp with time zone")),
} satisfies ColumnDescriptors;

export const authorMeta: EntityMetadata<Author> = {
  cstr: Author,
  type: "Author",
  baseType: undefined,
  idType: "tagged-string",
  idDbType: "int",
  tagName: "a",
  tableName: "author",
  supportsEmExecute: true,
  fields: {
    "id": { kind: "primaryKey", fieldName: "id", fieldIdName: undefined, required: true, serde: new SimpleFieldSerde("id", authorMetaColumns["id"]), immutable: true },
    "firstName": { kind: "primitive", fieldName: "firstName", fieldIdName: undefined, derived: false, required: true, protected: false, type: "string", serde: new SimpleFieldSerde("firstName", authorMetaColumns["firstName"]), immutable: false },
    "lastName": { kind: "primitive", fieldName: "lastName", fieldIdName: undefined, derived: false, required: true, protected: false, type: "string", serde: new SimpleFieldSerde("lastName", authorMetaColumns["lastName"]), immutable: false },
    "email": { kind: "primitive", fieldName: "email", fieldIdName: undefined, derived: false, required: true, protected: false, type: "string", serde: new SimpleFieldSerde("email", authorMetaColumns["email"]), immutable: false },
    "createdAt": { kind: "primitive", fieldName: "createdAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("createdAt", authorMetaColumns["createdAt"]), immutable: false, default: "schema" },
    "updatedAt": { kind: "primitive", fieldName: "updatedAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("updatedAt", authorMetaColumns["updatedAt"]), immutable: false, default: "schema" },
    "books": { kind: "o2m", fieldName: "books", fieldIdName: "bookIds", required: false, otherMetadata: () => bookMeta, otherFieldName: "author", otherColumnName: "author_id", serde: undefined, immutable: false },
  },
  columns: authorMetaColumns,
  allFields: {},
  fieldReadIndexes: { "createdAt": 0, "email": 1, "firstName": 2, "id": 3, "lastName": 4, "updatedAt": 5 },
  fieldReadWordCount: 1,
  orderBy: undefined,
  timestampFields: { createdAt: "createdAt", updatedAt: "updatedAt", deletedAt: undefined },
  config: authorConfig,
  factory: newAuthor,
  baseTypes: [],
  subTypes: [],
  nonDeferredFkOrder: 1,
  uniqueBy: [["email"]],
};

(Author as any).metadata = authorMeta;

export const bookMeta: EntityMetadata<Book> = {
  cstr: Book,
  type: "Book",
  baseType: undefined,
  idType: "tagged-string",
  idDbType: "int",
  tagName: "b",
  tableName: "book",
  supportsEmExecute: true,
  fields: {
    "id": { kind: "primaryKey", fieldName: "id", fieldIdName: undefined, required: true, serde: new SimpleFieldSerde("id", bookMetaColumns["id"]), immutable: true },
    "title": { kind: "primitive", fieldName: "title", fieldIdName: undefined, derived: false, required: true, protected: false, type: "string", serde: new SimpleFieldSerde("title", bookMetaColumns["title"]), immutable: false },
    "published": { kind: "primitive", fieldName: "published", fieldIdName: undefined, derived: false, required: false, protected: false, type: Date, serde: new SimpleFieldSerde("published", bookMetaColumns["published"]), immutable: false },
    "pages": { kind: "primitive", fieldName: "pages", fieldIdName: undefined, derived: false, required: true, protected: false, type: "number", serde: new SimpleFieldSerde("pages", bookMetaColumns["pages"]), immutable: false, default: "schema" },
    "createdAt": { kind: "primitive", fieldName: "createdAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("createdAt", bookMetaColumns["createdAt"]), immutable: false, default: "schema" },
    "updatedAt": { kind: "primitive", fieldName: "updatedAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("updatedAt", bookMetaColumns["updatedAt"]), immutable: false, default: "schema" },
    "author": { kind: "m2o", fieldName: "author", fieldIdName: "authorId", derived: false, required: true, otherMetadata: bookMetaColumns["authorId"].idMetadata!, otherFieldName: "books", serde: new SimpleFieldSerde("author", bookMetaColumns["authorId"]), immutable: false },
    "reviews": { kind: "o2m", fieldName: "reviews", fieldIdName: "reviewIds", required: false, otherMetadata: () => bookReviewMeta, otherFieldName: "book", otherColumnName: "book_id", serde: undefined, immutable: false },
    "tags": { kind: "m2m", fieldName: "tags", fieldIdName: "tagIds", required: false, derived: false, otherMetadata: () => tagMeta, otherFieldName: "books", serde: undefined, immutable: false, joinTableName: "book_tag", columnNames: ["book_id", "tag_id"], hasJoinTableId: true },
  },
  columns: bookMetaColumns,
  allFields: {},
  fieldReadIndexes: { "author": 0, "createdAt": 1, "id": 2, "pages": 3, "published": 4, "title": 5, "updatedAt": 6 },
  fieldReadWordCount: 1,
  orderBy: undefined,
  timestampFields: { createdAt: "createdAt", updatedAt: "updatedAt", deletedAt: undefined },
  config: bookConfig,
  factory: newBook,
  baseTypes: [],
  subTypes: [],
  nonDeferredFkOrder: 2,
};

(Book as any).metadata = bookMeta;

export const bookReviewMeta: EntityMetadata<BookReview> = {
  cstr: BookReview,
  type: "BookReview",
  baseType: undefined,
  idType: "tagged-string",
  idDbType: "int",
  tagName: "br",
  tableName: "book_review",
  supportsEmExecute: true,
  fields: {
    "id": { kind: "primaryKey", fieldName: "id", fieldIdName: undefined, required: true, serde: new SimpleFieldSerde("id", bookReviewMetaColumns["id"]), immutable: true },
    "rating": { kind: "primitive", fieldName: "rating", fieldIdName: undefined, derived: false, required: true, protected: false, type: "number", serde: new SimpleFieldSerde("rating", bookReviewMetaColumns["rating"]), immutable: false },
    "text": { kind: "primitive", fieldName: "text", fieldIdName: undefined, derived: false, required: false, protected: false, type: "string", serde: new SimpleFieldSerde("text", bookReviewMetaColumns["text"]), immutable: false },
    "createdAt": { kind: "primitive", fieldName: "createdAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("createdAt", bookReviewMetaColumns["createdAt"]), immutable: false, default: "schema" },
    "updatedAt": { kind: "primitive", fieldName: "updatedAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("updatedAt", bookReviewMetaColumns["updatedAt"]), immutable: false, default: "schema" },
    "book": { kind: "m2o", fieldName: "book", fieldIdName: "bookId", derived: false, required: true, otherMetadata: bookReviewMetaColumns["bookId"].idMetadata!, otherFieldName: "reviews", serde: new SimpleFieldSerde("book", bookReviewMetaColumns["bookId"]), immutable: false },
  },
  columns: bookReviewMetaColumns,
  allFields: {},
  fieldReadIndexes: { "book": 0, "createdAt": 1, "id": 2, "rating": 3, "text": 4, "updatedAt": 5 },
  fieldReadWordCount: 1,
  orderBy: undefined,
  timestampFields: { createdAt: "createdAt", updatedAt: "updatedAt", deletedAt: undefined },
  config: bookReviewConfig,
  factory: newBookReview,
  baseTypes: [],
  subTypes: [],
  nonDeferredFkOrder: 3,
};

(BookReview as any).metadata = bookReviewMeta;

export const tagMeta: EntityMetadata<Tag> = {
  cstr: Tag,
  type: "Tag",
  baseType: undefined,
  idType: "tagged-string",
  idDbType: "int",
  tagName: "t",
  tableName: "tag",
  supportsEmExecute: true,
  fields: {
    "id": { kind: "primaryKey", fieldName: "id", fieldIdName: undefined, required: true, serde: new SimpleFieldSerde("id", tagMetaColumns["id"]), immutable: true },
    "name": { kind: "primitive", fieldName: "name", fieldIdName: undefined, derived: false, required: true, protected: false, type: "string", serde: new SimpleFieldSerde("name", tagMetaColumns["name"]), immutable: false },
    "createdAt": { kind: "primitive", fieldName: "createdAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("createdAt", tagMetaColumns["createdAt"]), immutable: false, default: "schema" },
    "updatedAt": { kind: "primitive", fieldName: "updatedAt", fieldIdName: undefined, derived: "orm", required: false, protected: false, type: Date, serde: new SimpleFieldSerde("updatedAt", tagMetaColumns["updatedAt"]), immutable: false, default: "schema" },
    "books": { kind: "m2m", fieldName: "books", fieldIdName: "bookIds", required: false, derived: false, otherMetadata: () => bookMeta, otherFieldName: "tags", serde: undefined, immutable: false, joinTableName: "book_tag", columnNames: ["tag_id", "book_id"], hasJoinTableId: true },
  },
  columns: tagMetaColumns,
  allFields: {},
  fieldReadIndexes: { "createdAt": 0, "id": 1, "name": 2, "updatedAt": 3 },
  fieldReadWordCount: 1,
  orderBy: undefined,
  timestampFields: { createdAt: "createdAt", updatedAt: "updatedAt", deletedAt: undefined },
  config: tagConfig,
  factory: newTag,
  baseTypes: [],
  subTypes: [],
  nonDeferredFkOrder: 1,
  uniqueBy: [["name"]],
};

(Tag as any).metadata = tagMeta;

export const allMetadata = [authorMeta, bookMeta, bookReviewMeta, tagMeta];
configureMetadata(allMetadata);
