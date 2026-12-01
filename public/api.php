<?php

declare(strict_types=1);

require_once __DIR__ . '/../lib/shape/autoload.php';

use Shape\ShapeApp;
use Shape\ShapeRouter;

$config = ShapeApp::fromDatabase(__DIR__ . '/../config/database.php');
ShapeRouter::run($config, 'worklog');
