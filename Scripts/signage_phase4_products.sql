-- 사이니지 제품 카탈로그 (Phase 4)
-- sqlcmd -S localhost -d Sinage -i signage_phase4_products.sql -f 65001

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.signage_products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.signage_products (
        id                   INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        agent_id             INT NOT NULL,
        product_code         NVARCHAR(50) NOT NULL,
        product_name         NVARCHAR(200) NOT NULL,
        manufacturer         NVARCHAR(120) NULL,
        chip                 NVARCHAR(120) NULL,
        power_supply_brand   NVARCHAR(120) NULL,
        receiving_card       NVARCHAR(120) NULL,
        control_program      NVARCHAR(200) NULL,
        power_consumption    NVARCHAR(80) NULL,
        weight               NVARCHAR(80) NULL,
        as_period            NVARCHAR(80) NULL,
        cost                 DECIMAL(18,2) NOT NULL CONSTRAINT DF_signage_products_cost DEFAULT (0),
        selling_price        DECIMAL(18,2) NOT NULL CONSTRAINT DF_signage_products_selling DEFAULT (0),
        installation_cost    DECIMAL(18,2) NOT NULL CONSTRAINT DF_signage_products_install DEFAULT (0),
        shipping_cost        DECIMAL(18,2) NOT NULL CONSTRAINT DF_signage_products_ship DEFAULT (0),
        margin_rate          DECIMAL(9,2) NOT NULL CONSTRAINT DF_signage_products_margin DEFAULT (0),
        final_estimate_price DECIMAL(18,2) NOT NULL CONSTRAINT DF_signage_products_final DEFAULT (0),
        drawing_path         NVARCHAR(500) NULL,
        image_path           NVARCHAR(500) NULL,
        category             NVARCHAR(80) NULL,
        summary              NVARCHAR(500) NULL,
        show_on_homepage     BIT NOT NULL CONSTRAINT DF_signage_products_home DEFAULT (0),
        sort_order           INT NOT NULL CONSTRAINT DF_signage_products_sort DEFAULT (0),
        is_active            BIT NOT NULL CONSTRAINT DF_signage_products_active DEFAULT (1),
        deleted              BIT NOT NULL CONSTRAINT DF_signage_products_deleted DEFAULT (0),
        created_at           DATETIME2(0) NOT NULL CONSTRAINT DF_signage_products_created DEFAULT (SYSDATETIME()),
        updated_at           DATETIME2(0) NULL
    );
    CREATE INDEX IX_signage_products_agent ON dbo.signage_products(agent_id);
    CREATE INDEX IX_signage_products_home ON dbo.signage_products(show_on_homepage, sort_order);
END
GO
