<?php
// The same 24-unit artwork works inline (inheriting currentColor) and as a standalone
// image or CSS mask. Only read bundled files. Labels belong to the surrounding control.
function hbHubIcon(string $name, string $class = '', int $size = 0): string
{
    static $icons = [];
    if (!isset($icons[$name])) {
        if (!preg_match('/\A[a-z][a-z0-9-]*\z/', $name)) {
            throw new InvalidArgumentException('Invalid icon name');
        }
        $icons[$name] = trim(file_get_contents(__DIR__ . '/../images/icons/' . $name . '.svg'));
    }

    $dimension = $size > 0 ? (string) $size : '1em';
    $classes = htmlspecialchars(trim('ui-icon ' . $class), ENT_QUOTES, 'UTF-8');
    return '<svg class="' . $classes . '" width="' . $dimension . '" height="' . $dimension
        . '" aria-hidden="true" focusable="false"' . substr($icons[$name], 4);
}
