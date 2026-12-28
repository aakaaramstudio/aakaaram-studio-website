<?php
declare(strict_types=1);

final class CategoryController
{
    public static function index(): never
    {
        $stmt = Database::pdo()->query(
            'SELECT c.*, COUNT(p.id) AS product_count
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id AND p.is_published = 1
             WHERE c.is_active = 1
             GROUP BY c.id
             ORDER BY c.sort_order ASC, c.id ASC'
        );
        Response::ok(['categories' => $stmt->fetchAll()]);
    }
}
